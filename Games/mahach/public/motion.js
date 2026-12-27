// Характер движений: у каждого бойца своя стойка, походка, выход на бой, вызов сопернику и радость победы.
// Только рисунок: урон, время ударов и расстояния здесь не меняются, правила про этот файл не знают.
//
// Координаты те же, что в moves.js: x вперёд к сопернику, y вверх от пояса, z к камере.
// p — сдвиги тела, R и L — ближний и дальний кулак, rf и lf — ближняя и дальняя стопа (их высота от пола).
import {T,pi,clamp,smooth} from './model.js'

const v=new T.Vector3(),to=(limb,x,y,z,k)=>limb.lerp(v.set(x,y,z),k)
// Плавно войти и выйти: 0 до from, 1 посередине, 0 после till.
const span=(t,from,till,edge=.16)=>smooth((t-from)/edge)*(1-smooth((t-till+edge)/edge))
const turns=new WeakMap() // чья сейчас очередь развлекаться и чем
const BEAT=126/60*pi // столько ударов в минуту у музыки боя
// Стопа за цикл шага: [где она от −1 сзади до 1 впереди, насколько поднята, носок вверх]. Первую половину едет под телом назад ровно с его скоростью,
// поэтому на полу стоит как вкопанная, вторую половину летит вперёд. Назад тот же цикл крутится в другую сторону.
export const tread=g=>{const u=((g/pi)%2+2)%2,q=u-1;return u<1?[1-2*u,0,.34*(1-smooth(u/.2))-.5*smooth((u-.62)/.38)]:[((12-8*q)*q-2)*q-1,Math.sin(pi*q),.84*smooth(q)-.5]}

// stride — длина шага, lift — насколько отрывает стопу, bob — подпрыгивает на шаге, lean — наклон вперёд,
// roll — качает плечами, narrow — ставит стопы на одну линию, wide — ширина стойки, hop — пружинит обеими ногами.
//
// tire(поза, сила, вдох) — как переводит дух, когда здоровья почти нет.
// guard(поза, сила) — как закрывается. pose.jolt: 1 в миг, когда в блок попали, дальше гаснет. wall — насколько щит отнесён вперёд: ладонь, козырёк и сумка остаются за ним.
// dash(поза, {u, k, way, foot, arc, hard}) — рывок: u — секунд от начала, k — сила позы, way — вперёд 1 или назад −1, hard — оттолкнулся от края арены.
//   foot(стопа, [[с какой секунды, по какую, доля пути]], высота) — перенести ногу: до и после она стоит на полу. arc(a, b) — горка от a до b.
const plain={wall:0,stride:.4,lift:.24,bob:.05,lean:.13,roll:.05,narrow:0,wide:.5,enter:'flip'}
export const manner={
  // Высокий и лёгкий, как боксёр: переносит вес с ноги на ногу, отрывает пятку, кулаки ходят кругами и отстают от плеч.
  pasha:{...plain,stride:.5,bob:.08,lean:.12,roll:.1,wide:.54,
    stand(pose){
      const {p,R,L,rf,lf,t}=pose,u=t*3.3,w=Math.sin(u),hop=Math.max(0,Math.sin(2*u+.5)),late=Math.sin(u-.75),dip=Math.cos(2*u+.2)
      p.x+=.1*w;p.y+=.06*hop;p.h-=.075+.035*dip;p.lean+=.03-.06*w;p.yaw+=.13*Math.sin(u-.45);p.roll+=.018*w;p.nod+=.045*Math.sin(2*u-1.1);p.look-=.07*late
      R.set(.5+.07*Math.cos(2*u-.9)+.05*late,.82+.065*Math.sin(2*u-.9),.42);L.set(.84+.07*Math.cos(2*u-2.4)-.05*late,1.0+.06*Math.sin(2*u-2.4),-.32)
      const back=Math.max(0,w)**2,front=Math.max(0,-w)**2
      rf.y+=.07*back+.03*hop;p.rs-=.3*back;lf.y+=.05*front+.03*hop;p.ls+=.16*front
    },
    // Бьёт кулаком в ладонь, одна бровь вверх.
    dare(pose,a,k){const {p,R,L}=pose,hit=Math.abs(Math.sin(a*8.5))**.7,jolt=Math.max(0,Math.cos(a*17))*(1-hit);p.lean-=(.06+.05*jolt)*k;p.nod-=(.06+.09*jolt)*k;p.h-=.04*jolt*k;p.yaw-=.12*k;to(R,.68-.4*hit,.66+.08*hit,.34+.12*hit,k);to(L,.84+.04*jolt,.68-.03*jolt,.02,k);pose.brow=.9*k;pose.angry=.5*k},
    // По очереди: быстрый перебор ногами и «я шею простудил», большим пальцем в шею.
    fidget(pose,a,k){
      const {p,R,L,rf,lf}=pose
      if(pose.turn%2){const poke=Math.abs(Math.sin(a*8));p.yaw-=.55*k;p.look-=(.45+.06*poke)*k;p.nod+=(.1-.07*poke)*k;p.lean+=.06*k;p.roll-=.03*k;to(R,.5-.08*poke,.87,.37,k);to(L,.24,.3,-.6,k);pose.call=k>.3;pose.angry=-.8*k;return}
      const s=Math.sin(a*24),c=Math.cos(a*24);p.y+=.06*Math.abs(s)*k;p.lean-=.08*k;p.yaw+=.12*c*k;rf.x+=.28*s*k;lf.x-=.28*s*k;rf.y+=.1*Math.max(0,c)*k;lf.y+=.1*Math.max(0,-c)*k;p.rs-=.3*Math.max(0,c)*k;p.ls-=.3*Math.max(0,-c)*k
      R.x+=.1*c*k;L.x-=.1*c*k},
    // Высокая защита: локти сжаты, подбородок спрятан, лицо видно над перчатками.
    guard({p,R,L,jolt=0},k){p.h-=(.18+.05*jolt)*k;p.lean-=.05*k;p.nod-=(.18+.1*jolt)*k;p.yaw+=.1*k;to(R,.56-.16*jolt,1.02,.3,k);to(L,.66-.16*jolt,1.2,-.1,k)},
    // Вперёд — подскок, как у боксёра: передняя летит, задняя толкает. Назад отпрыгивает на носках, руки у лица.
    dash({p,R,L,rf,lf},{k,way,foot,arc}){
      if(way>0){foot(lf,[[0,.16]],.24);foot(rf,[[.08,.29]],.2);p.y+=.12*arc(.02,.24)*k;p.lean-=(.34*arc(-.06,.3)-.1*arc(.22,.46))*k;p.h-=(.1+.1*arc(.18,.4))*k;p.yaw-=.16*k;p.rs-=.8*arc(0,.3)*k;to(R,.4,1.02,.4,k);to(L,.92,1.08,-.26,k)}
      else{foot(rf,[[0,.17]],.2);foot(lf,[[.07,.28]],.3);p.y+=.14*arc(.02,.26)*k;p.lean+=(.22*arc(-.04,.32)-.1*arc(.24,.46))*k;p.h-=.1*arc(.18,.42)*k;p.ls+=.5*arc(.05,.28)*k;p.rs-=.5*arc(.0,.2)*k;to(R,.3,1.0,.4,k);to(L,.52,1.18,-.22,k)}
    },
    // Подпрыгивает от радости: присел, взлетел, руки догоняют; через раз поджимает колено и трясёт кулаком.
    win(pose,a,k){
      const {p,R,L,rf,lf}=pose,beat=a*1.55,n=Math.floor(beat),q=beat-n,up=clamp((q-.22)/.6),h=4*up*(1-up),dip=Math.sin(pi*clamp(q/.22))+.6*Math.sin(pi*clamp((q-.82)/.18)),odd=n%2?1:0,late=smooth((q-.3)/.3)*(1-smooth((q-.86)/.14))
      p.y+=.44*h*k;p.h-=.2*dip*k;p.lean+=(.08*h-.12*dip)*k;p.yaw+=(odd?-.18:.16)*h*k;p.roll+=(odd?.05:-.05)*h*k;p.nod+=(.22*h-.1*dip)*k
      rf.y+=(.3*h+.34*h*odd)*k;lf.y+=(.3*h+.34*h*(1-odd))*k;rf.x+=.12*h*odd*k;p.rs-=.4*h*k;p.ls-=.4*h*k
      to(R,-.74+.1*late,1.2+.5*late,.4,k);to(L,.92-.1*late,1.2+.46*late,.16,k);pose.brow=.8*k}
  },
  // Уличный: низко, вразвалку, руки опущены, смотрит исподлобья.
  voviko:{...plain,wall:.24,stride:.42,lift:.23,bob:.055,lean:.16,roll:.2,wide:.54,enter:'walk',
    stand({p,R,L,rf,lf,t,calm}){
      // Тяжёлый и косолапый: переваливается с ноги на ногу, корпус идёт первым, голова и руки догоняют.
      const w=t*2.5,s=Math.sin(w),late=Math.sin(w-.7),sink=Math.abs(Math.cos(w))**1.5,k=calm?.4:1
      p.h-=.05+.075*sink*k;p.lean-=.1+.04*sink*k;p.yaw+=.2*s*k;p.x+=.09*s*k;p.roll-=.035*s*k
      p.nod-=.05-.05*Math.cos(2*w-1.1)*k;p.look+=.06*Math.sin(t*1.3)-.07*late*k
      R.set(.46+.11*late*k,.46+.08*Math.cos(w-.7)*k,.54);L.set(.74-.11*late*k,.76+.08*Math.sin(2*w-.6)*k,-.36)
      rf.y+=.07*Math.max(0,s)**2*k;lf.y+=.07*Math.max(0,-s)**2*k
    },
    // Поправил козырёк и ткнул в соперника кулаком. Козырёк берёт дальней рукой, чтобы рукав не закрывал лицо.
    dare({p,R,L},a,k){const cap=span(a,0,.42),point=smooth((a-.38)/.12);p.nod-=.18*cap*k;to(L,.9,1.44,-.12,cap*k);to(L,1.2,1.02,-.18,point*k);p.yaw-=.2*point*k;p.lean-=.08*point*k},
    // По очереди: поправляет козырёк и чешет бороду, косясь на зрителя.
    fidget({p,R,L},a,k){
      const own=turns.get(R)??{a:9,n:0};if(a<own.a)own.n++;own.a=a;turns.set(R,own)
      if(own.n%2){p.nod-=.16*k;p.look+=.18*Math.sin(a*9)*k;to(L,.9,1.44+.03*Math.sin(a*22),-.12,k)}
      else{p.look-=.34*k;p.nod+=.1*k;p.yaw-=.14*k;to(R,.36,.9+.035*Math.sin(a*24),.66,k)}
    },
    // Прячется в шубу, как черепаха: плечом вперёд, рукава крест-накрест перед носом, наружу только козырёк.
    guard({p,R,L,jolt=0},k){p.h-=(.24+.08*jolt)*k;p.yaw-=.34*k;p.lean-=(.1-.12*jolt)*k;p.nod-=.3*k;p.look+=.12*k;to(R,.72-.14*jolt,.92,.02,k);to(L,.6-.14*jolt,.74,.42,k)},
    // Вперёд идёт тараном, плечом, и дважды топает. Назад пятится вразвалку, руки не поспевают.
    dash({p,R,L,rf,lf},{k,way,foot,arc}){
      if(way>0){foot(lf,[[0,.13,.62],[.22,.33]],.2);foot(rf,[[.06,.22]],.24);p.yaw-=.7*k;p.lean-=.4*k;p.h-=(.2+.07*arc(.1,.2)+.08*arc(.3,.44))*k;p.nod-=.16*k;p.roll+=(.05*arc(0,.16)-.05*arc(.14,.34))*k;to(R,-.12,.5,.72,k);to(L,.62,.6,.16,k)}
      else{foot(rf,[[0,.15,.6],[.21,.32]],.18);foot(lf,[[.07,.25]],.2);p.lean-=.16*k;p.h-=(.12+.07*arc(.1,.22))*k;p.roll+=(-.07*arc(0,.16)+.08*arc(.14,.34))*k;p.yaw+=(.25*arc(0,.18)-.25*arc(.16,.36))*k;to(R,.84,.26+.1*arc(.05,.3),.62,k);to(L,1.02,.66,-.44,k)}
    },
    // Чокается двумя синими бутылками.
    win({p,R,L,rf,lf},a,k){const s=Math.sin(a*5),clink=Math.max(0,s)**3,sway=Math.sin(a*5-.8);p.lean+=.06*k;p.nod+=.16*k;p.yaw-=.25*k;p.h-=.1*Math.abs(s)**2*k
      // Приплясывает, как медведь: таз влево, плечи вправо, на каждый звон подпрыгивает.
      p.roll+=.07*sway*k;p.x+=.07*s*k;p.yaw+=.12*sway*k;p.y+=.09*clink*k;rf.y+=.1*Math.max(0,-sway)*k;lf.y+=.1*Math.max(0,sway)*k
      // Чокается у груди, чтобы лицо было видно, а потом вскидывает обе.
      const up=smooth((a-1.5)/.3);to(R,-.42+.36*clink-.34*up,.3+.1*clink+1.12*up,.8-.4*up,k);to(L,.8-.36*clink+.2*up,.3+.1*clink+1.12*up,.6-.3*up,k)}
  },
  // Весь бой слушает музыку: кивает точно в долю, ближней рукой крутит пластинку. Тапочки не отрывает, а шаркает.
  dimos:{...plain,stride:.38,lift:.1,bob:.045,lean:.08,roll:.15,enter:'slide',
    stand({p,R,L,lf,t,calm}){
      // Тело ведут бёдра: сначала таз, за ним плечи, последней голова. Носок тапка отбивает долю.
      const k=calm?.3:1,beat=t*BEAT,down=Math.cos(beat)**2,late=Math.cos(beat-.55)**2,half=Math.sin(beat),drag=Math.sin(beat-.6),tap=Math.max(0,Math.sin(beat*2-.4))
      p.h-=(.02+.12*down)*k;p.x+=.075*half*k;p.roll-=.035*half*k;p.yaw+=.17*drag*k;p.lean+=.05-.06*late*k;p.nod+=(.09-.25*late)*k;p.look-=.08*drag*k
      p.rs=.3*tap*k;lf.y+=.05*Math.max(0,half)*k;p.ls=-.25*Math.max(0,half)*k
      R.set(.58+.17*drag*k,.5+.1*late*k,.44);L.set(.74-.07*drag*k,1.0-.13*late*k,-.32)
    },
    // Прижал наушник и машет залу в такт.
    dare({p,R,L},a,k){const b=Math.abs(Math.sin(a*BEAT));p.look-=.2*k;p.nod-=.1*b*k;to(R,-.12,1.3,.72,k);to(L,.72,1.5+.22*b,-.2,k)},
    // По очереди: скретчит в воздухе и слушает одним ухом, разминая плечи.
    fidget(pose,a,k){
      const {p,R,L}=pose
      if(pose.turn%2){const b=Math.sin(a*BEAT);p.yaw-=.3*k;p.look-=.34*k;p.roll+=.05*b*k;p.nod-=(.06+.1*Math.abs(b))*k;to(R,-.16,1.3,.7,k);to(L,.8,.6+.12*b,-.2,k);return}
      const s=Math.sin(a*21);p.nod-=.14*k;p.h-=.07*k;p.lean-=.08*k;to(R,.72+.24*s,.42,.42,k);to(L,.5,1.24,-.3,k);p.yaw+=.14*s*k},
    // Руки крестом, как диджей показывает «глуши»: предплечья закрывают грудь и лицо.
    guard({p,R,L,jolt=0},k){p.h-=(.13+.05*jolt)*k;p.lean+=(.04+.06*jolt)*k;p.nod-=.12*k;p.yaw+=.14*k;to(R,.66-.16*jolt,1.2,-.16,k);to(L,.62-.16*jolt,1.14,.36,k)},
    // Тапочки скользят: вперёд едет, как на катке, откинувшись, а назад уходит лунной походкой.
    dash({p,R,L,rf,lf},{k,way,foot,arc}){
      if(way>0){lf.x+=.34*k;rf.x-=.06*k;p.ls+=.42*k;p.h-=(.24+.08*arc(.0,.14))*k;p.lean+=(.34-.2*arc(.26,.46))*k;p.yaw-=.5*k;p.look-=.1*k;p.nod+=.05*k;to(R,-.84,.84,.7,k);to(L,1.06,1.12,-.4,k)}
      else{foot(rf,[[.0,.17]],.02);foot(lf,[[.15,.34]],.02);const one=arc(-.06,.18),two=arc(.14,.4);lf.y+=.13*one*k;p.ls-=.95*one*k;rf.y+=.13*two*k;p.rs-=.95*two*k;p.lean-=.16*k;p.h-=.06*k;p.yaw-=.34*k;p.nod-=.26*k;p.look-=.12*k;to(R,.02,1.3,.66,k);to(L,-.36,.2,-.5,k)}
    },
    win({p,R,L,lf},a,k){const b=Math.abs(Math.sin(a*BEAT/1));p.h-=.16*b*k;lf.y+=.12*Math.max(0,Math.sin(a*BEAT))*k;p.yaw+=.2*Math.sin(a*BEAT)*k;p.nod-=.14*b*k;p.roll+=.05*Math.sin(a*BEAT)*k;to(R,-.62,1.24,.52,k);to(L,.86,1.46+.26*b,.16,k)}
  },
  // Самая маленькая и быстрая: пружинит с ноги на ногу, вес переезжает в бёдра, кулаки отстают и дорисовывают восьмёрку.
  yanchik:{...plain,stride:.27,lift:.28,bob:.11,lean:.1,roll:.07,wide:.36,enter:'spin',
    stand({p,R,L,rf,lf,t}){
      const u=t*8.2,hop=.5-.5*Math.cos(u),land=(1-hop)**3,s=Math.sin(u/2),late=Math.sin(u/2-.7),high=.5-.5*Math.cos(u-.8)
      p.y+=.1*hop;p.h+=.07-.1*land;p.x+=.055*s;p.roll+=.045*s;p.yaw+=.12*late;p.look+=.1*Math.sin(t*2.1)-.06*late;p.nod+=.04*Math.sin(u-.9)
      R.set(.43+.06*late,.74+.07*high,.37);L.set(.62-.06*late,.92+.06*high,-.27)
      rf.y+=.06*hop+.09*Math.max(0,s)*hop;lf.y+=.06*hop+.09*Math.max(0,-s)*hop
    },
    // Раз-два по воздуху: бедро ведёт, кулак догоняет, после каждого удара присела.
    dare({p,R,L},a,k){
      const s=Math.sin(a*13),lead=Math.sin(a*13+.6),r=Math.max(0,s)**1.4,l=Math.max(0,-s)**1.4
      p.yaw+=.46*lead*k;p.roll+=.05*lead*k;p.x+=.07*Math.abs(s)*k;p.h-=.07*(1-Math.abs(s))*k;p.look-=.3*lead*k
      to(R,.46+.62*r,.72+.16*r,.34-.16*r,k);to(L,.5+.6*l,.78+.16*l,-.26+.1*l,k)
    },
    // По очереди: откинула волосы и нетерпеливо смотрит на часы, постукивая носком.
    fidget(pose,a,k){
      const {p,R,L,rf}=pose
      if(pose.turn%2){
        const tap=Math.max(0,Math.sin(a*17));p.yaw-=.3*k;p.look-=.12*k;p.nod-=(.2+.03*tap)*k;p.lean+=.04*k;p.roll-=.04*k;rf.y+=.07*tap*k
        to(L,.6,.66,.34,k);to(R,-.16,.12,.56,k);return
      }
      const sweep=smooth(a/.5),toss=span(a,.42,1.05,.2),back=Math.sin(Math.min(1,a/1.1)*pi)
      p.look-=.26*k;p.roll-=.07*toss*k;p.nod+=(-.1*(1-toss)+.24*toss)*k;p.yaw-=.12*back*k;p.h-=.03*back*k
      to(R,.24-.5*sweep,1.02+.24*Math.sin(sweep*pi*.6),.66-.08*sweep,k)
    },
    // Домиком: обе руки над головой, как под дождём, сама сжалась в комок.
    guard({p,R,L,jolt=0},k){p.h-=(.24+.08*jolt)*k;p.lean-=.06*k;p.nod-=(.12+.1*jolt)*k;p.y-=.05*k;to(R,.46-.1*jolt,1.44-.08*jolt,.36,k);to(L,.6-.1*jolt,1.46-.08*jolt,-.12,k)},
    // Вперёд прыгает в шпагате, как гимнастка, назад уходит через сальто.
    dash({p,R,L,rf,lf},{u,k,way,foot,arc}){
      const fly=arc(.02,.32),down=arc(.28,.46)
      if(way>0){p.y+=.46*fly*k;p.h-=.2*down*k;p.lean-=(.14*fly+.1*down)*k;lf.x+=.42*fly*k;rf.x-=.5*fly*k;lf.y+=.2*fly*k;rf.y+=.26*fly*k;p.rs-=1.1*fly*k;p.ls-=.3*fly*k;p.nod+=.1*fly*k;to(R,-.36,1.16,.8,Math.max(fly,.3)*k);to(L,.86,1.3,-.6,Math.max(fly,.3)*k)}
      else{const over=smooth((u-.03)/.31);p.y+=.72*fly*k;p.h-=(.22*down+.16*arc(-.08,.1))*k;p.roll+=6.283*over;rf.lerp(v.set(.72,.62,-.08),fly*k);lf.lerp(v.set(-.02,.72,.06),fly*k);to(R,.5,.5,.42,fly*k);to(L,.56,.5,-.36,fly*k)}
    },
    // Прыгает с букетом, приземляясь мягко, потом с закрытыми глазами нюхает его и снова вскидывает.
    win({p,R,L,rf,lf},a,k){
      const sniff=span(a,1.5,2.7,.24),u=a*7.4,jump=1-sniff,h=Math.max(0,Math.sin(u))*jump,sink=Math.max(0,-Math.sin(u))**1.5*jump,s=Math.sin(u/2)*jump
      p.y+=.3*h*k;p.h-=.13*sink*k;rf.y+=(.1+.12*Math.max(0,s))*h*k;lf.y+=(.1+.12*Math.max(0,-s))*h*k;p.yaw+=.16*s*k;p.look+=.1*s*k;p.roll+=(.07*s+.06*sniff)*k;p.nod-=.2*sniff*k;p.shut=sniff
      to(R,-.62,1.28+.14*h-.12*sink,.4,k);to(L,.82,1.24+.2*h-.14*sink,.2,k);to(R,.12,.5,.74,sniff*k);to(L,.5,.3,.5,sniff*k)
    }
  },
  // Стоит боком, как на подиуме: рука на поясе, вес медленно переходит с ноги на ногу. Сначала идут бёдра, за ними плечи, голова, а кисть отстаёт последней.
  nastya:{...plain,wall:.4,stride:.46,lift:.17,bob:.04,lean:.03,roll:.2,narrow:.85,wide:.38,enter:'walk',
    stand({p,R,L,rf,lf,t}){
      const w=lag=>Math.sin(t*2-lag),hip=w(0),chest=w(.5),face=w(.95),wrist=w(1.35)
      // Раз в несколько секунд откидывает волосы: короткий рывок головой, волосы летят следом.
      const toss=span(t%7.4,5.9,6.6,.2)
      p.x+=-.05+.055*hip;p.h+=.03-.035*hip*hip;p.lean+=.1+.03*chest;p.yaw+=.15*chest-.06;p.roll+=.022*hip
      p.nod+=.08*toss-.02*face;p.look+=.07*face-.2-.26*toss*Math.sin((t%7.4-5.9)*7) // лицо вполоборота к зрителю: видны оба глаза и вся улыбка. nod у повёрнутой головы заваливает её вбок, поэтому он маленький
      R.set(-.1+.02*chest,.1+.02*hip,.5);L.set(.8+.05*chest,.96+.06*wrist,-.2+.05*Math.cos(t*2-1.35))
      rf.x+=.05*Math.max(0,hip);lf.x-=.04*Math.max(0,-hip);lf.y+=.035*Math.max(0,-hip)
    },
    // Показала маникюр: рука выплывает снизу, пальцы перебирают.
    dare({p,R,L},a,k){const wave=Math.sin(a*13);p.look-=.14*k;p.nod+=(.02+.03*wave)*k;p.yaw-=.12*k;p.lean+=.06*k;to(R,.5+.02*wave,.94+.05*Math.sin(a*13-.8),.7,k);to(L,.1,.14,-.46,k)},
    // Достала пилку и подпиливает ногти: соперник подождёт. Саму пилку показывает fighters.js по p.file.
    fidget(pose,a,k){const {p,R,L}=pose,saw=Math.sin(a*24),blow=smooth((a-.72)/.1);p.look-=(.12-.1*blow)*k;p.nod-=(.12-.08*blow)*k;p.lean+=.07*k;p.yaw-=.1*k;p.file=k;pose.hold=k>.35?filing:null;to(L,.8,.92+.1*blow,.42-.05*blow,k);to(R,.42+.1*saw*(1-blow)-.16*blow,.84+.05*saw*(1-blow)-.1*blow,.72,k)},
    // Отвернулась и выставила ладонь: «поговори с рукой».
    guard({p,R,L,jolt=0},k){p.h-=(.06+.06*jolt)*k;p.lean+=(.12+.08*jolt)*k;p.yaw+=.5*k;p.look-=.34*k;p.nod+=.04*k;to(R,.92-.16*jolt,1.2,.3,k);to(L,.16,.12,-.5,k);p.palm=k>.02?['open',[0,-1.2,.1],k]:p.palm},
    // Вперёд — длинный шаг по подиуму, волосы летят. Назад — пируэт на носке, волосы хлещут по кругу.
    dash({p,R,L,rf,lf},{u,k,way,foot,arc}){
      if(way>0){foot(lf,[[0,.2]],.24);foot(rf,[[.12,.34]],.16);p.y+=.07*arc(.04,.26)*k;p.lean-=(.16*arc(-.04,.3)-.12*arc(.24,.46))*k;p.yaw+=(.4*arc(0,.24)-.3*arc(.2,.46))*k;p.roll+=.05*arc(0,.3)*k;p.rs-=.9*arc(.0,.3)*k;to(R,-.1,.1,.52,k);to(L,.92,1.16,-.34,k)}
      else{const spin=smooth(u/.36);p.turn-=6.283*spin;p.y+=.1*arc(.02,.32)*k;p.h+=.05*arc(0,.36)*k;p.h-=.1*arc(.3,.46)*k;const on=arc(-.02,.38)*k;rf.x+=.34*on;lf.x-=.34*on;rf.y+=.1*on;lf.y+=.26*on;p.rs-=.9*on;p.ls-=.8*on;p.nod+=.08*on;to(R,-.36,1.2,.62,on);to(L,.42,1.36,-.5,on)}
    },
    // Дует на ногти, взмахивает волосами и показывает маникюр с двух рук, пританцовывая бёдрами в такт.
    win({p,R,L,rf,lf},a,k){
      const flip=span(a,1.35,1.95,.18),show=smooth((a-1.85)/.25),beat=a*BEAT/2,sway=Math.sin(beat)*show,after=Math.sin(beat-.7)*show,wave=.05*Math.sin(a*11)
      p.x+=.07*sway*k;p.yaw-=(.16-.2*after)*k;p.lean+=(.06+.03*after)*k;p.roll+=.05*sway*k;p.h-=(.05*Math.abs(sway)+.1*span(a,1.2,1.5,.12))*k
      p.nod+=(-.08*(1-smooth((a-1.35)/.2))+.14*flip)*k;p.look+=(.55*flip*Math.sin((a-1.35)*7)+.1*after)*k
      rf.x+=.08*Math.max(0,sway)*k;lf.y+=.06*Math.max(0,-sway)*k
      to(R,.36,.96+.02*Math.sin(a*12),.8,k*(1-show));to(L,.2,.08,-.46,k*(1-show))
      to(R,-.5+.05*after,1.36+wave,.62,k*Math.max(flip*.9,show));to(L,.74+.05*after,1.36-wave,.5,k*show)
    }
  }
}
// Стоит спокойно, как на смене, но всё время косится по сторонам: вдруг кабаны. На бой вбегает и оглядывается.
manner.albina={...plain,wall:.36,stride:.42,lift:.24,bob:.06,lean:.12,roll:.09,wide:.46,enter:'run',
  stand({p,R,L,t}){
    const s=Math.sin(t*2.7),peek=Math.sin(t*.9)**15
    p.h-=.015*Math.abs(s);p.yaw+=.07*s;p.x+=.04*Math.sin(t*1.7);p.look-=.6*peek;p.lean+=.02
    R.set(.5+.04*s,.7+.05*Math.cos(t*2.7),.46);L.set(.76-.04*s,.92+.05*Math.sin(t*2.7+1),-.3)
  },
  // Как хирург перед операцией: рука вверх, оттянула резинку перчатки далеко вниз, отпустила, щёлк, и рука отскочила.
  dare(pose,a,k){
    const {p,R,L}=pose,pull=smooth((a-.14)/.36)*(1-smooth((a-.56)/.04)),snap=a<.58?0:Math.exp(-(a-.58)*7),shake=Math.sin((a-.58)*34)*snap
    p.look-=.34*k;p.lean+=(.02+.14*pull-.12*snap)*k;p.yaw-=(.2+.16*pull-.3*snap)*k;p.nod-=(.02+.12*pull-.16*snap)*k;p.h-=(.09*pull-.05*snap)*k
    to(L,.84-.05*pull,1.34-.16*pull+.16*snap+.05*shake,.02,k);to(R,.66-.92*pull-.4*snap,1.06-.86*pull+.5*snap,.38+.3*pull+.1*snap,k)
    pose.brow=(.3+.6*snap)*k
  },
  // Озирается.
  fidget({p,R},a,k){p.look+=.7*Math.sin(a*6.4)*k;p.h-=.08*k;to(R,.12,1.76,.78,k);p.palm=['open',[-1.24,.04,.43],k]}, // ладонь козырьком над глазами, лицо открыто
  // Выставила обе перчатки и отвернулась: только не трогай, стерильно.
  guard({p,R,L,jolt=0},k){p.h-=(.12+.05*jolt)*k;p.lean+=(.16+.08*jolt)*k;p.look-=.42*k;p.nod-=.06*k;to(R,.84-.2*jolt,.98,.4,k);to(L,.9-.2*jolt,1.1,-.2,k);p.palm=k>.02?['open',[0,-1.2,.1],k]:p.palm},
  // Бахилы не держат: вперёд семенит и ловит равновесие, назад отпрыгивает с перепугу, руки вверх.
  dash({p,R,L,rf,lf,t},{u,k,way,foot,arc}){
    if(way>0){const w=Math.sin(u*30),c=Math.cos(u*30);foot(lf,[[0,.09,.4],[.17,.26]],.14);foot(rf,[[.05,.17,.72],[.25,.36]],.16);p.lean+=(-.24+.2*Math.sin(u*17))*k;p.h-=.08*k;p.roll+=.07*w*k;p.look-=.3*k;to(R,.06+.42*w,1.2+.4*c,.86,k);to(L,.5-.42*w,1.2-.4*c,-.8,k)}
    else{foot(rf,[[.02,.22]],.34);foot(lf,[[.03,.24]],.36);p.y+=.22*arc(.02,.25)*k;p.h-=(.14*arc(.2,.44)-.05*arc(0,.2))*k;p.lean+=(.2*arc(-.02,.3)-.16*arc(.22,.46))*k;p.look-=.3*k;p.nod+=.08*k;to(R,-1.02,1.46,.5,k);to(L,.86,1.66,-.46,k)}
  },
  // Пьёт воду залпом, «восстанавливает водный баланс», выдыхает, а потом скачет с бутылкой: норма выполнена, кабанов нет.
  win({p,R,L,rf,lf},a,k){
    const sip=p.sip=span(a,.3,1.45,.2)*k,gulp=sip*Math.abs(Math.sin(a*9)),phew=span(a,1.45,1.8,.12),toast=smooth((a-1.75)/.22),u=(a-1.75)*7.2,h=Math.max(0,Math.sin(u))*toast,sink=Math.max(0,-Math.sin(u))**1.5*toast,s=Math.sin(u/2)*toast
    p.lean+=(.05+.13*sip-.16*phew+.05*h)*k;p.nod+=(.04+.24*sip+.05*gulp-.2*phew+.08*h)*k;p.h+=(.02-.05*gulp-.14*phew-.12*sink)*k;p.y+=.24*h*k;p.yaw+=.2*s*k;p.roll+=.05*s*k
    rf.y+=(.1+.24*Math.max(0,s))*h*k;lf.y+=(.1+.24*Math.max(0,-s))*h*k;p.rs-=.5*h*k;p.ls-=.5*h*k
    to(R,T.MathUtils.lerp(T.MathUtils.lerp(.62,.47,sip),-.9+.06*s,toast),T.MathUtils.lerp(T.MathUtils.lerp(.42,1.0,sip),1.34+.2*h,toast),T.MathUtils.lerp(T.MathUtils.lerp(.66,.74,sip),.46,toast),k);to(L,.44+.4*toast,.12+(1.24+.2*h)*toast,-.4+.3*toast,k)
  }
}
// Статная: спина прямая, подбородок вверх, но бёдра и плечи сами ходят в такт, как в клубе. На бой выходит шагом.
manner.ira={...plain,wall:.4,stride:.45,lift:.17,bob:.035,lean:.04,roll:.18,narrow:.7,wide:.42,enter:'walk',
  stand({p,R,L,rf,lf,t,calm}){
    // Бёдра идут первыми, плечи за ними, голова и кулаки ещё позже: волна снизу вверх.
    const k=calm?.3:1,at=w=>Math.sin(t*BEAT/2-w),hips=at(0),chest=at(.5),down=Math.abs(Math.cos(t*BEAT/2-.2))
    p.lean+=.07+.02*at(1)*k;p.h+=.03-.055*down*k;p.nod+=.05-.05*Math.abs(at(1.1))*k;p.yaw+=.17*chest*k;p.x+=.06*hips*k-.03;p.roll+=.04*hips*k;p.look-=.08*at(.9)*k
    R.set(.44+.08*at(.9)*k,.62+.07*Math.cos(t*BEAT-1)*k,.48);L.set(.78-.07*at(1.1)*k,.94-.06*Math.cos(t*BEAT-1.3)*k,-.3)
    rf.y+=.05*Math.max(0,hips)*k;lf.y+=.05*Math.max(0,-hips)*k // пятка поднимается, когда вес на другой ноге
  },
  // Два пальца у глаза: «виктория», как на фото.
  dare({p,R,L},a,k){p.look-=.3*k;p.nod+=.06*k;p.yaw-=.2*k;p.roll+=.05*k;p.lean+=.06*k;to(R,-.2+.03*Math.sin(a*9),1.36,.62,k);to(L,.5,.16,-.4,k)},
  // По очереди: заправляет прядь за ухо и стряхивает пылинку с плеча пальто.
  fidget(pose,a,k){
    const {p,R}=pose
    if(pose.turn%2){const f=Math.max(0,Math.sin(a*13));p.look-=.42*k;p.nod-=.14*k;p.yaw-=.1*k;to(R,.36+.22*f,.74+.08*f,.4+.1*f,k);return}
    p.look-=.24*k;p.nod+=.08*k;p.roll+=.05*k;to(R,-.1+.04*Math.sin(a*5),1.26+.07*Math.sin(a*7),.56,k)
  },
  // Закрылась сумкой: держит её за ремень перед лицом. Саму сумку показывает fighters.js.
  guard({p,R,L,jolt=0},k){p.h-=(.06+.05*jolt)*k;p.lean+=(.08+.08*jolt)*k;p.yaw+=.3*k;p.nod+=.02*k;to(R,.8-.2*jolt,1.66,.16,k);to(L,.74-.2*jolt,1.0,-.24,k)},
  // Вперёд — па из ча-ча-ча: перешаг, бёдра, рука вверх. Назад отступает по-королевски и ладонью: стоп.
  dash({p,R,L,rf,lf},{u,k,way,foot,arc}){
    if(way>0){const s=Math.sin(u*2*pi/.23);foot(lf,[[0,.12,.55],[.2,.31]],.12);foot(rf,[[.08,.22]],.14);p.yaw+=.36*s*k;p.x+=.05*s*k;p.roll+=.07*s*k;p.lean+=.03*k;p.h-=.06*Math.abs(s)*k;p.rs-=.6*arc(0,.24)*k;to(R,-.34,1.3,.62,k);to(L,.56,.2,-.46,k)}
    else{foot(rf,[[0,.18]],.16);foot(lf,[[.1,.31]],.14);p.lean+=.16*k;p.h+=.02*k;p.yaw+=.4*k;p.nod+=.1*k;p.look-=.2*k;p.ls+=.4*arc(.08,.32)*k;to(R,.94,1.08,.3,k);to(L,.3,.12,-.5,k);p.palm=k>.02?['open',[0,-1.2,.1],k]:p.palm}
  },
  // Танцует с бокалом: качает бёдрами с ноги на ногу, отпивает, потом кружится, и пальто летит следом.
  win({p,R,L,rf,lf},a,k){
    const at=w=>Math.sin(a*BEAT/2-w),b=at(0),d=Math.abs(at(.2)),sip=p.sip=span(a,1.5,2.4,.25)*k,spin=smooth(clamp((a-2.75)/.8)),fly=span(a,2.75,3.55,.2)
    p.h-=(.02+.1*d)*k;p.x+=.12*b*k*(1-sip);p.yaw+=.22*at(.5)*k*(1-sip*.7);p.roll+=.08*b*k*(1-sip*.6);p.look+=.12*at(.9)*k;p.nod+=(.14*sip-.05*d)*k;p.lean+=.05*k
    rf.y+=.12*Math.max(0,b)*k;lf.y+=.12*Math.max(0,-b)*k;p.turn+=6.283*spin;p.y+=.1*Math.sin(pi*spin)*k
    to(R,-.62+.1*at(.9)+.2*fly,1.3+.12*d-.3*fly,.5,k);to(L,T.MathUtils.lerp(.8+.1*at(.9),.42,sip),T.MathUtils.lerp(1.36+.18*Math.abs(at(.7)),.98,sip),T.MathUtils.lerp(.2,.72,sip),k)
  }
}
manner.yulia=manner.liza=plain

const filing={R:{pose:'pinch',up:[-.3,1,.35]}} // пилка в щепоти, см. hvat.js
// Руки на выходе: u — сколько пройдено, k — сила позы, к приземлению гаснет.
manner.voviko.come=({p,R,L},u,k)=>{const s=Math.sin(3.4*u*pi/.8);p.lean-=.06*k;p.nod-=.1*k;p.roll+=.05*s*k;to(R,.1-.42*s,.12+.05*Math.abs(s),.62,k);to(L,.3+.42*s,.14,-.52,k)}
manner.dimos.come=({p,R,L},u,k)=>{p.nod-=.08*k;to(R,-.86,.96,.5,k);to(L,.94,1.06,-.4,k)}
manner.yanchik.come=({p,R,L},u,k)=>{to(R,-.3,1.62,.4,k);to(L,.34,1.66,-.3,k)}
manner.nastya.come=({p,R,L},u,k)=>{const s=Math.sin(3.4*u*pi/.8-.6);p.lean+=.1*k;p.nod+=.06*k;to(R,-.12,.1,.52,k);to(L,.3+.5*s,.2+.1*Math.abs(s),-.52,k)}
manner.ira.come=({p,R,L},u,k)=>{p.nod+=.06*k;p.look-=.3*k;to(R,-.3,.34,.6,k);to(L,.74+.13*Math.sin(u*17),1.62,-.1,k)}
manner.albina.come=({p,R,L},u,k)=>{const s=Math.sin(3.4*u*pi/.62);to(R,.34-.5*s,.62+.22*Math.max(0,-s),.52,k);to(L,.44+.5*s,.66+.22*Math.max(0,s),-.44,k)}

// Здоровья на донышке: кулаки уже не держатся, каждый переводит дух по-своему. k — сила позы, b — вдох 1, выдох 0, t — время.
// Паша упёрся рукой в бедро, вторую ещё держит у подбородка.
manner.pasha.tire=({p,R,L},k,b)=>{p.h-=(.2-.08*b)*k;p.lean-=(.3-.13*b)*k;p.yaw+=.08*k;p.nod+=(.16+.1*b)*k;to(R,.1,-.16+.05*b,.46,k);to(L,.62,.6+.12*b,-.24,k)}
// Вовико повесил руки плетьми, и они болтаются.
manner.voviko.tire=({p,R,L,t},k,b)=>{const s=Math.sin(t*2.3),late=Math.sin(t*2.3-.8);p.h-=(.12-.07*b)*k;p.lean-=(.16-.1*b)*k;p.roll+=.05*s*k;p.nod-=(.04-.1*b)*k;to(R,.26-.14*late,-.3+.04*b,.52,k);to(L,.42-.14*late,-.26+.04*b,-.42,k)}
// DiMos сложился пополам, обе руки на коленях, голову задрал.
manner.dimos.tire=({p,R,L},k,b)=>{p.h-=(.24-.09*b)*k;p.lean-=(.42-.14*b)*k;p.nod+=(.3+.1*b)*k;to(R,.06,-.24+.05*b,.44,k);to(L,.46,-.2+.05*b,-.3,k)}
// Янчик обмахивается ладошкой и отдувается.
manner.yanchik.tire=(pose,k,b)=>{const {p,R,L,t}=pose,w=Math.sin(t*(pose.calm?5:19));p.h-=(.1-.05*b)*k;p.lean+=(.1-.06*b)*k;p.nod+=(.12+.06*b)*k;p.look-=.16*k;to(R,.62,1.02+.1*w,.34,k);to(L,-.04,.02,-.44,k);if(k>.3)p.palm=['open',[-.7,.2+.5*w,.7],k]}
// Анастейша упёрла руку в бок и делает вид, что всё в порядке.
manner.nastya.tire=({p,R,L},k,b)=>{p.h-=(.07-.05*b)*k;p.lean-=(.12-.12*b)*k;p.yaw+=.22*k;p.nod+=(.02+.12*b)*k;to(R,-.2,.12+.03*b,.5,k);to(L,.44,.02+.05*b,-.5,k)}
// У Альбины подкашиваются ноги, руки висят впереди.
manner.albina.tire=({p,R,L,rf,lf,t},k,b)=>{const s=Math.sin(t*2.7),slip=Math.max(0,s)**3,late=Math.sin(t*2.7-.7);p.h-=(.14+.1*slip-.07*b)*k;p.lean-=(.26-.1*b)*k;p.roll+=.045*s*k;p.nod+=(.06+.1*b)*k;lf.x+=.2*slip*k;to(R,.42-.08*late,-.04+.06*b,.46,k);to(L,.6-.08*late,.06+.06*b,-.3,k)}
// Ирина Викторовна держится за сердце, другой рукой обмахивается.
manner.ira.tire=({p,R,L,t,calm},k,b)=>{const w=Math.sin(t*(calm?4:15));p.h-=(.08-.05*b)*k;p.lean+=(.1-.08*b)*k;p.yaw+=.16*k;p.nod+=(.08+.1*b)*k;p.look-=.12*k;to(R,.02,.66+.04*b,.5,k);to(L,.84,1.24+.03*w,-.1,k);if(k>.3){p.palm=['open',[0,.2,.42],k];p.palmL=['open',[0,.8,1.35+.5*w],k]}}

// Выход на бой, первые 0,78 секунды. Возвращает фазу шага, если боец не прыгает, а идёт.
export function enter(kind,p,u,calm){
  p.x=-3.4*(1-u)
  if(calm)return null
  if(kind==='walk')return 3.4*u*pi/.8
  if(kind==='run'){p.lean=-.2*(1-u);p.look=-1.9*Math.sin(pi*Math.min(1,u*1.3));p.y=.1*Math.abs(Math.sin(u*12));return 3.4*u*pi/.62}
  if(kind==='slide'){
    // Вкатывается в тапочках, два раза обернувшись.
    const k=1-(1-u)**2;p.x=-3.4*(1-k);p.turn=-12.566*(1-k);p.lean=.14*(1-u);p.h=-.12*Math.sin(pi*u);return null
  }
  p.y=Math.sin(pi*u)*(kind==='spin'?1.2:1.5);p.limp=(kind==='spin'?.15:.4)*Math.sin(pi*u)
  if(u<1){if(kind==='spin')p.turn=-12.566*(1-u)**1.3;else p.roll=6.283*(1-u)**1.2}
  return null
}

// Пружина: тянется к цели, проскакивает и успокаивается. Шаг мелкий, поэтому не взрывается и на медленном экране.
export function spring(stiff,damp){
  let x=0,s=0
  return {
    get x(){return x},push(k){s+=k},reset(){x=s=0},
    step(dt,goal=0){for(let left=Math.min(dt,.1);left>1e-5;left-=.008){const h=Math.min(left,.008);s+=((goal-x)*stiff-s*damp)*h;x+=s*h}return x}
  }
}
export {span}
