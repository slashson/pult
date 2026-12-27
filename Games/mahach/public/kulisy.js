// Кулисы суперов: на время приёма за бойцами вспыхивает свой фон, и идея читается с одного взгляда. Хот-доги — горчичные лучи, «Вайбкодер» — дождь из кода, «Кабаны» — закатный лес.
// Один щит стоит за бойцами, вторая плоскость лежит на полу и отражает его. Рисунок выбирает kind, поэтому шейдер один и готовится до боя.
// Новый супер: строчка в themes. Новый рисунок: имя в kinds и ветка в drawing(). Рядом с бойцами рисунок сам становится тише, см. quiet.
import {T,clamp,smooth,group,add,texture} from './model.js'
import {moves} from './moves.js'

const kinds=['swirl','rays','stripes','tiles','alarm','code','vinyl','rally','bars','leaves','frost','petals','sale','flight','claws','acid','hearts','forest','beer','smoke','impact']
// deep — тень, mid — основной цвет, hot — свет. even — насколько рисунок виден и вдали от героя 0…1, tail — сколько фон держится после последнего удара.
export const themes={
  pashaMini:{kind:'swirl',deep:0x06200d,mid:0x1f7d2f,hot:0xffb03a},
  pashaMid:{kind:'rays',deep:0x4a0c04,mid:0xd43a0c,hot:0xffc21a},
  pasha:{kind:'stripes',deep:0x32030a,mid:0xb50e1e,hot:0xffcc00,tail:.25},
  vovikoMini:{kind:'tiles',deep:0x04243c,mid:0x1682b4,hot:0xc6f5ff},
  vovikoMid:{kind:'alarm',deep:0x33041f,mid:0xcf1a5c,hot:0xffc4da},
  voviko:{kind:'code',deep:0x02140a,mid:0x12a548,hot:0xb4ffcd,even:.55,tail:.3},
  dimosMini:{kind:'vinyl',deep:0x14041f,mid:0xc4218a,hot:0x35e0ff},
  dimosMid:{kind:'rally',deep:0x030b2c,mid:0x1c50e0,hot:0xffd24a,even:.45},
  dimos:{kind:'bars',deep:0x0c0424,mid:0xff2f92,hot:0x35e0ff,tail:.3},
  yanchikMini:{kind:'leaves',deep:0x03150a,mid:0x2c9a4e,hot:0xffa86e,even:.3},
  yanchikMid:{kind:'frost',deep:0x04142c,mid:0x2a78c8,hot:0xe4f6ff},
  yanchik:{kind:'petals',deep:0x2c0418,mid:0xd2366f,hot:0xffcfe0},
  nastyaMini:{kind:'sale',deep:0x5c0608,mid:0xec2a1c,hot:0xffe03a,even:.2},
  nastyaMid:{kind:'flight',deep:0x0a3a78,mid:0x4aa8f4,hot:0xfff0cf,even:.55},
  nastya:{kind:'claws',deep:0x2c0208,mid:0xc4102f,hot:0xff6a86,tail:.25},
  albinaMini:{kind:'acid',deep:0x06210a,mid:0x3da31c,hot:0xd8ff5a},
  albinaMid:{kind:'hearts',deep:0x3a0a2a,mid:0xe04c8e,hot:0xffd9ea},
  albina:{kind:'forest',deep:0x1a0a05,mid:0xf0852a,hot:0xffd98a,even:.75,tail:.3},
  iraMini:{kind:'beer',deep:0x4a2203,mid:0xe08c12,hot:0xfff0b8},
  iraMid:{kind:'smoke',deep:0x04303c,mid:0x2cc0c4,hot:0xffb070,even:.4}
}

/* ---------- шейдер ---------- */
const BACK=-2.94 // толпа и декорации начинаются дальше, реквизит приёмов стоит ближе
const common=`
  varying vec3 w;uniform vec3 deep,mid,hot;uniform vec2 from,to;uniform float t,show,wipe,side,beat,even;uniform int kind;
  float glare(vec2 p){vec2 q=(p-from)*vec2(.82,1.);float r2=dot(q,q);return exp(-r2*.05)*.72+exp(-r2*.3)*.3;} // сияние за спиной героя
`
const drawing=`
  uniform sampler2D glyphs;
  const float TAU=6.2831853;
  float px,swap=0.; // px — точка экрана в единицах сцены, swap — где вместо основного цвета сразу второй
  float sq(float x){return x*x;} // не pow(x,2.): от числа ниже нуля pow вправе дать что угодно, на одних видеокартах верно, на других битые точки
  float h1(float n){return fract(sin(n*127.1+3.7)*43758.5453);}
  float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
  mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
  // Край шириной в точку экрана: d — расстояние до него внутри (плюс) и снаружи (минус).
  float edge(float d){return smoothstep(-px,px,d);}
  float line(float d,float wide){return smoothstep(wide+px,wide-px,abs(d));}
  // Лучи от середины. Ширину края считаем сами: у шва угла производная врёт.
  float fan(float a,float r,float n,float shift){float x=a/TAU*n+shift,e=px*n/(TAU*max(r,.06));return smoothstep(.25+e,.25-e,abs(fract(x)-.5));}
  float dots(vec2 p,float cell,float size){return edge((size-length(fract(p/cell)-.5))*cell);}
  // Знак из таблицы 4 на 4, place — место внутри клетки 0…1.
  float sign_(vec2 place,float n,float cell){
    vec2 at=vec2(mod(n,4.),floor(n/4.));place=clamp(place,.02,.98);
    return textureLod(glyphs,(at+place)/4.,log2(max(1.,px/cell*128.))).a;
  }
  float heart(vec2 p){p.y+=.03;p.x*=.92;float k=dot(p,p)-.1;return k*k*k-p.x*p.x*p.y*p.y*p.y*.42;} // меньше нуля — внутри
  // Пузырьки поднимаются рядами, в каждой клетке свой.
  float bubbles(vec2 p,float cell,float speed,out float spark){
    p.x/=cell;float col=floor(p.x);p.y=p.y/cell-t*speed*(.6+.8*h1(col));vec2 id=vec2(col,floor(p.y)),f=fract(vec2(p.x,p.y))-.5;
    float n=h2(id),rad=.1+.26*n*n;f-=vec2(n-.5,h2(id+7.)-.5)*(.9-2.*rad);f.x+=.05*sin(t*3.+n*20.);
    float d=length(f),on=step(.35,h2(id+3.));spark=on*smoothstep(rad*.3,0.,length(f-vec2(-rad,rad)*.42));
    return on*(smoothstep(rad+.04,rad,d)*(.25+.75*smoothstep(rad*.55,rad,d)));
  }
  float leaf(float a,float r,float n,float reach,float seed,out float vein){
    float s=TAU/n,x=a/s,id=floor(x+.5),f=(x-id)*s,big=reach*(.78+.44*h1(id+seed)),u=clamp(r/big,0.,1.);
    float wide=s*.44*pow(max(sin(3.14159*pow(u,.62)),0.),.75)*(1.+.05*sin(r*9.+id)),d=(wide-abs(f))*max(r,.05);
    vein=line(f*r,.022)+.5*smoothstep(.12,0.,abs(fract(r*2.1-abs(f)*r*1.7)-.5))*smoothstep(0.,.1,d);
    return edge(d)*step(r,big);
  }
  // Возвращает: x — сколько основного цвета 0…1, y — сколько света поверх, z — затемнение.
  vec3 draw(vec2 p,vec2 q,float r,float a,float quiet){
    if(kind==0){ // пьяный водоворот, двоится
      float s=sin(3.*a+r*1.9-t*2.4+.9*sin(r*.9-t*1.3)),d=sin(3.*a+r*1.9-t*2.4+.9*sin(r*.9-t*1.3)+.75),sp;
      float b=bubbles(p,1.1,.8,sp);
      return vec3(.42+.58*smoothstep(-.25,.35,s),(.16*smoothstep(.72,.96,d)+.3*b*.5+sp*.8)*quiet,.3*smoothstep(.2,-.6,s));
    }
    if(kind==1){ // лучи закусочной и две волны горчицы
      float f=fan(a,r,18.,t*.16),big=smoothstep(2.4,9.,r)*.46,d=dots(turn(.6)*p,.34,big),y=q.y+1.35,m=0.;
      for(int i=0;i<2;i++){float k=float(i),v=y-k*4.5+.34*sin(q.x*(2.6-.4*k)-t*(3.2-6.4*k))*(1.+.15*sin(q.x));m+=line(v,.13)+.35*line(v-.05,.04);}
      return vec3(mix(.42,1.,f)*(1.-.35*d),(.24*f*smoothstep(7.,1.,r)+m*.9*smoothstep(.5,2.6,abs(q.x)))*quiet,.2*d);
    }
    if(kind==2){ // полосы доставки летят назад, за героем пыль скорости
      float x=(p.x*side*-1.+p.y*.7)*.42-t*1.5,f=fract(x),e=px*.6,wide=smoothstep(.25+e,.25-e,abs(f-.5)),thin=smoothstep(.03+e,.03-e,abs(f-.86)),row=floor(p.y*5.),fly=fract(p.x*side*.09+t*(1.1+h1(row))+h1(row*1.7));
      float dash=step(.72,h1(row+4.))*smoothstep(0.,.02,fly)*exp(-fly*9.)*line(fract(p.y*5.)-.5,.2);
      return vec3(.4+.6*wide,(thin*.8+dash*1.1)*quiet,.25*(1.-wide));
    }
    if(kind==3){ // кафель, по нему ходят блики воды, снизу плещет
      vec2 g=p*1.25,id=floor(g),f=abs(fract(g)-.5);float n=h2(id),grout=smoothstep(.485,.455,max(f.x,f.y)),bevel=smoothstep(.36,.45,max(f.x,f.y));
      vec2 c=p*1.15;float k=0.;for(int i=0;i<3;i++){c+=.55*sin(c.yx*1.5+vec2(t*1.3,-t*1.1)+float(i));k+=abs(sin(c.x+c.y*.6));}
      float net=pow(1.-clamp(abs(k/3.-.63)*1.7,0.,1.),7.),y=p.y-1.0-.22*sin(p.x*1.6+t*2.6)-.12*sin(p.x*3.7-t*3.4),sea=edge(-y),lip=line(y,.05);
      return vec3(mix((.34+.3*n+.4*net)*grout,.86+.25*net,sea),(net*.36*grout+bevel*.05+lip*.75+sea*net*.3)*quiet,(1.-grout)*.35*(1.-sea));
    }
    if(kind==4){ // крик зубчатыми кругами и мигалка
      float saw=abs(fract(a/TAU*22.)-.5),x=(r+saw*.42)*.62-t*1.7,f=fract(x),e=px*.8,ring=smoothstep(.2+e,.2-e,abs(f-.5));
      float beam=pow(max(0.,cos(a-t*4.2)),9.)+pow(max(0.,cos(a-t*4.2+3.14159)),9.);
      return vec3(.42+.5*ring+.3*beam,(ring*.2*smoothstep(1.,3.,r)*smoothstep(12.,3.,r)+beam*.34*smoothstep(.6,3.,r))*quiet,.2*(1.-ring));
    }
    if(kind==5){ // дождь из кода в два слоя
      float lit=0.,head=0.;
      for(int i=0;i<2;i++){
        float k=float(i),cw=.42-.13*k,ch=cw*1.28;vec2 g=vec2(p.x+k*(p.x-cameraPosition.x)*.18+k*3.3,p.y)/vec2(cw,ch),id=floor(g);
        float n=h1(id.x+k*57.),rows=26.,d=mod(id.y+t*(7.+9.*n)+n*97.,rows),tail=exp(-d*.12)*step(.16,h1(id.x*1.3+k*11.));
        float what=floor(h2(id+floor(t*(1.5+3.*h2(id))))*15.),s=sign_(fract(g),what,ch);
        lit+=s*tail*(1.-.55*k);head+=s*smoothstep(1.6,.2,d)*(1.-.5*k)*step(.16,h1(id.x*1.3+k*11.));
      }
      return vec3(.3+1.15*lit,(head*1.9+lit*lit*.55)*mix(quiet,1.,.25),.1);
    }
    if(kind==6){ // пластинка: дорожки, блик бежит по кругу
      float g=.5+.5*sin(r*30.),gap=smoothstep(.06,.0,abs(fract(r*.62+.1)-.5)),s=pow(abs(cos(a-t*2.6)),18.),u=pow(abs(cos(a-t*2.6+1.1)),40.),core=edge(1.35-r),n=line(r-1.35,.05)+line(r-8.2,.07);
      swap=u;return vec3((.22+.2*g+.75*max(s,u)*(.6+.4*g))*(1.-gap*.6)+core*.7,(u*.2*g+n*.8+.08*s)*quiet,gap*.3);
    }
    if(kind==7){ // ночное ралли: длинные следы фар и размытые огни города несутся назад
      float lit=0.,gold=0.,bokeh=0.;
      for(int i=0;i<3;i++){
        float k=float(i),s=2.1+2.3*k,y=p.y*s+k*.37,row=floor(y),n=h1(row+k*31.),f=fract(p.x*side/(15.+9.*n)+t*(.9+.9*n+.2*k)+n*7.),v=(fract(y)-.5)*(5.+2.*n),d=smoothstep(0.,.006,f)*exp(-f*(3.4+3.*n))*step(.4,h1(row*1.9+k))*exp(-v*v)/(1.+.3*k);
        lit+=d*step(n,.6);gold+=d*step(.6,n);
      }
      for(int i=0;i<2;i++){
        float k=float(i);vec2 g=vec2(p.x+side*t*(5.5-2.*k),p.y-2.1-.7*k)/(2.3-.5*k),id=floor(g),f=fract(g)-.5;float n=h2(id+k*9.),rad=.17+.16*n;f-=(vec2(n,h2(id+4.))-.5)*.3;
        bokeh+=step(.45,h2(id+2.+k))*step(-1.1,id.y)*step(id.y,.6)*smoothstep(rad+.03,rad-.02,length(f))*(.55+.45*smoothstep(rad-.09,rad,length(f)))*(.5+.5*n);
      }
      float road=smoothstep(1.7,-.2,p.y),mark=step(.45,fract(p.x*side*.3+t*2.6))*line(p.y-.55,.06);
      return vec3(.3+1.1*lit+.55*bokeh*(1.-road),(gold*1.5+lit*.45+mark*.7+bokeh*.2*(1.-road))*quiet,.4*road);
    }
    if(kind==8){ // эквалайзер
      float cw=.56,x=p.x/cw,id=floor(x),near=exp(-sq((id*cw-from.x)*.13)),h=.5+near*(1.1+1.5*abs(sin(t*6.3+id*1.7)*sin(t*3.9+id*.83))+2.6*beat*(.6+.4*sin(id*2.3))),y=p.y/.26,on=step((floor(y)+.5)*.26,h),cell=edge((.36-abs(fract(x)-.5))*cw)*edge((.34-abs(fract(y)-.5))*.26);
      float cap=step(abs((floor(y)+.5)*.26-h),.26),ring=line(r-(1.-beat)*9.,.05+.16*beat)*beat;
      swap=on*cell*smoothstep(1.,4.6,p.y);return vec3(.2+.95*on*cell,(cap*cell*.5+ring*.9)*mix(quiet,1.,.3),.3*on*(1.-cell));
    }
    if(kind==9){ // листья веером, двумя рядами, качаются
      float v1,v2,b=a+1.5708,l2=leaf(b+.05*sin(t*1.3)+.2,r,13.,7.4,3.,v2),l1=leaf(b-.06*sin(t*1.7),r,9.,4.7,11.,v1);
      float base=.24+.42*l2*(.55+.45*smoothstep(1.,6.,r));base=mix(base,.62+.4*smoothstep(.5,4.,r),l1);
      return vec3(base,(.2*v2*l2*(1.-l1)+.32*v1*l1)*quiet,.55*(1.-l1)*(1.-l2)+.3*l2*(1.-l1)*smoothstep(6.,4.4,r));
    }
    if(kind==10){ // лёд, и он двоится в глазах
      float all=0.,ice=0.;
      for(int s=0;s<2;s++){
        vec2 g=(p+(float(s)-.5)*vec2(.62*sin(t*1.9),.16*cos(t*1.5)))*.62,i=floor(g),f=fract(g);float a1=9.,a2=9.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=o+vec2(h2(i+o),h2(i+o+9.3))-f;float d=dot(c,c);if(d<a1){a2=a1;a1=d;}else a2=min(a2,d);}
        float k=sqrt(a2)-sqrt(a1);all+=smoothstep(.07,.0,k)*.5;ice+=smoothstep(.0,.7,k)*.5;
      }
      return vec3(.36+.5*ice+.22*fbm(p*1.3),(all*.62+.1*ice*ice)*quiet,.0);
    }
    if(kind==11){ // роза раскрывается, летят лепестки
      float tone=.2,rim=0.;
      for(int i=5;i>=0;i--){float k=float(i),n=5.+k,R=.9+1.32*k+.16*sin(t*1.6+k),e=R*(.82+.24*abs(sin(a*n*.5+k*1.9+t*.12*(mod(k,2.)*2.-1.)))),in_=edge(e-r);tone=mix(tone,mix(.95,.34,smoothstep(0.,1.15,e-r))-.05*k,in_);rim=mix(rim,line(e-r,.03),in_);}
      vec2 g=vec2(p.x+.5*sin(p.y*.9+t),p.y+t*1.25)*.74,id=floor(g),f=fract(g)-.5;float n=h2(id);f=turn(n*6.+t*(1.+n))*(f-(vec2(n,h2(id+4.))-.5)*.4);float drop=step(.62,h2(id+2.))*smoothstep(.02,-.02,length(f*vec2(1.,2.1))-.15);
      return vec3(tone,(rim*.45+drop*.75)*quiet,0.);
    }
    if(kind==12){ // распродажа: лучи и проценты
      float f=fan(a,r,24.,-t*.2);vec2 g=turn(-.24)*(p+vec2(t*.5,t*.22))/1.75;g.x+=.5*mod(floor(g.y),2.);float s=sign_(fract(g),15.,1.75);
      return vec3(mix(.5,1.,f),(s*.85*smoothstep(1.6,3.6,r)+f*.16*smoothstep(6.,1.,r))*quiet,.12*(1.-f));
    }
    if(kind==13){ // полёт: облака и ветер летят навстречу, путь пунктиром
      vec2 d=normalize(vec2(side,.34)),u=vec2(dot(q,d),dot(q,vec2(-d.y,d.x)));float puff_=fbm(vec2(u.x*.2+t*1.9,u.y*.62)),cloud=smoothstep(.46,.6,puff_),lip=smoothstep(.46,.52,puff_)*smoothstep(.66,.52,puff_),wind=0.;
      for(int i=0;i<2;i++){float k=float(i),y=u.y*(2.2+1.9*k)+k*.4,row=floor(y),n=h1(row+k*17.),f=fract(u.x/(11.+6.*n)+t*(1.2+n)+n*5.),v=(fract(y)-.5)*7.;wind+=step(.45,h1(row+8.+k))*smoothstep(0.,.008,f)*exp(-f*5.)*exp(-v*v);}
      float x=(p.x-from.x)*side,far=max(2.,(to.x-from.x)*side),arc=q.y-1.15-2.1*(1.-sq((x-far*.5)/(far*.5))),path=line(arc,.06)*step(.42,fract(x*1.9-t*2.6))*step(.3,x)*step(x,far);
      return vec3(.4+.7*cloud,(cloud*.16+lip*.14+wind*.9)*quiet+path*.9,.0);
    }
    if(kind==14){ // пять полос от когтей
      vec2 dir=normalize(vec2(side*.55,-1.)),n=vec2(-dir.y,dir.x);float x=dot(q,n),y=dot(q,dir),lit=0.,halo=0.;
      for(int i=0;i<5;i++){float k=float(i),late=.09*k,grow=smoothstep(0.,.22,t-.42-late),off=(k-2.)*1.15+.07*y*y*.5*side-.3,len=(5.6-.5*abs(k-2.)),d=abs(x-off)/max(.05,1.-sq(clamp(abs(y+.3)/len,0.,1.))),on=step(y,mix(-len,len,grow));lit+=on*smoothstep(.13,.06,d)*step(abs(y+.3),len);halo+=on*exp(-d*d*9.)*step(abs(y+.3),len);}
      float scratch=smoothstep(.62,.9,fbm(vec2(x*5.,y*.35)));
      return vec3(.4+.45*halo+.14*scratch,(lit*1.5+halo*.32)*(.6+.4*quiet)*(1.+.7*beat),.12*scratch);
    }
    if(kind==15){ // соты молекул и кислотные пузыри
      vec2 g=p*.95,s=vec2(1.,1.7320508),h=s*.5,A=mod(g,s)-h,B=mod(g-h,s)-h,c=dot(A,A)<dot(B,B)?A:B,id=g-c;c=abs(c);float d=.5-max(dot(c,normalize(s)),c.x),n=h2(floor(id*4.+.5)),pulse=.5+.5*sin(t*3.+n*30.),wall=smoothstep(.055,.025,d),sp;
      float b=bubbles(p+vec2(.3,0.),.85,1.3,sp);
      return vec3(.34+.4*step(.72,n)*pulse+.34*wall+.4*b,(wall*.16+.3*b+sp*1.1+.12*step(.72,n)*pulse)*quiet,.0);
    }
    if(kind==16){ // сердечки плывут вверх, бьются вместе
      vec2 g=p/1.7;float col=floor(g.x);g.y-=t*(.3+.26*mod(col,2.))+.5*mod(col,2.);vec2 id=vec2(col,floor(g.y)),f=fract(g)-.5;float n=h2(id),puls=1.+.14*pow(abs(sin(t*4.6)),6.),big=(.66+.42*n)*puls;f=turn((n-.5)*.8)*f/big;
      float e=.75*px/1.7/big,k=heart(f),grad=length(vec2(heart(f+vec2(e,0.))-k,heart(f+vec2(0.,e))-k))+1e-7,s=smoothstep(.8,-.8,k/grad),in_=smoothstep(.8,-.8,heart(f*1.35)/grad),shine=smoothstep(.085,.04,length((f-vec2(-.13,.12))*vec2(1.,1.3)));
      return vec3(.46+.54*s,(s*(.2+.35*n)-.12*s*in_+shine*.7)*quiet,.0);
    }
    if(kind==17){ // закатный лес: низкое солнце, туман, чёрные стволы в три ряда
      vec2 at=vec2(mix(from.x,to.x,.45),2.5);float away=length((p-at)*vec2(.8,1.)),disc=smoothstep(1.75,1.6,away),sun=exp(-away*away*.055),tone=.3+.8*sun+.4*disc,dark=0.,heat=disc*.9+.34*sun;
      float fog=fbm(vec2(p.x*.3+t*.45*side,p.y*.75));
      for(int i=0;i<3;i++){
        float k=float(i),cell=2.1+1.5*k,x=(p.x+(p.x-cameraPosition.x)*(.7-.35*k))/cell+k*.37,id=floor(x),n=h1(id+k*23.),lean=(h1(id+k*7.+2.)-.5)*.14,f=(fract(x)-.5-(n-.5)*.55)*cell+lean*p.y+.04*sin(p.y*1.7+n*9.),wide=(.1+.1*n)*(1.+.55*k)*(1.+.9*exp(-p.y*1.2)),trunk=edge(wide-abs(f));
        // Сучья: короткие косые штрихи от ствола.
        float up=p.y*(.8-.1*k)+n*5.,s=fract(up)-.5,where=floor(up),way=h1(where+id*3.)>.5?1.:-1.,arm=step(0.,f*way)*edge(.05+.02*k-abs(s/(.8-.1*k)-abs(f)*.75+.25))*step(abs(f),.55+.4*h1(where+id))*step(1.8,p.y);
        float crown=smoothstep(.0,.12,p.y-6.1+.7*k-1.5*fbm(vec2(p.x*.8+k*9.,k*3.+t*.1)));trunk=max(max(trunk,arm),crown*(k>1.5?0.:1.));
        tone=mix(tone,(.62-.24*k)*(.35+.7*sun),trunk);heat*=1.-trunk;dark=mix(dark,.1+.38*k,trunk);
      }
      float mist=smoothstep(2.6,-.2,p.y)*(.35+.85*fog),b_=atan(p.x-at.x,p.y-at.y+.01),ray=pow(max(.5+.5*sin(b_*17.+sin(b_*5.)*2.),0.),4.)*smoothstep(1.4,3.4,away)*smoothstep(9.,3.,away)*.2,mote=0.;
      {vec2 g=(p+vec2(t*.3*side,t*.16))*1.4,id=floor(g),f=fract(g)-.5-(vec2(h2(id),h2(id+5.))-.5)*.7;mote=step(.7,h2(id+1.))*smoothstep(.055,.0,length(f))*(.5+.5*sin(t*3.+h2(id)*9.));}
      return vec3(mix(tone,.92,mist*.75),(heat+ray+mist*.22+mote*.6)*mix(quiet,1.,.5),dark*(1.-mist*.85));
    }
    if(kind==18){ // пиво: пузырьки и шапка пены
      float s1,s2,b=bubbles(p,.8,1.7,s1)+.6*bubbles(p*1.6+3.,.8,2.3,s2),y=p.y-5.1-.3*sin(p.x*.9+t*.8)-.5*fbm(p*1.1+vec2(0.,-t*.2)),foam=smoothstep(-.05,.1,y),wave=.12*sin(p.x*1.3+p.y*.7+t*1.4);
      return vec3(mix(.48+.3*smoothstep(-1.,6.,p.y)+wave+.35*b,1.,foam),mix((.34*b+s1+s2*.7)*quiet,.5+.4*fbm(p*3.),foam),.0);
    }
    if(kind==19){ // дым завитками, у губ тлеет огонёк
      vec2 g=q*.36+vec2(-t*.16*side,-t*.1);g+=.85*vec2(fbm(g*1.5+vec2(t*.2,0.)),fbm(g*1.5+vec2(4.,-t*.22)))-.42;float s=fbm(g*1.9),v=fbm(g*3.1+s*2.4),curl=pow(max(1.-abs(2.*v-1.),0.),6.);
      return vec3(.3+.95*smoothstep(.34,.7,s)*(.55+.6*v),(.3*curl*smoothstep(.35,.6,s))*quiet+.22*exp(-r*r*.5),.18*smoothstep(.5,.3,s));
    }
    // Удар: чёрные и белые клинья комикса сходятся на сопернике.
    vec2 c=p-to;float R=length(c),b=atan(c.y,c.x),x=b/TAU*64.,id=floor(x),n=h1(id+floor(t*24.)*.37),in_=1.5+2.4*n,f=abs(fract(x)-.5),wedge=smoothstep(.02,-.02,f-.46*smoothstep(in_,in_+7.,R));
    return vec3(1.-.9*wedge,(1.-wedge)*.4*smoothstep(1.,6.,R),wedge);
  }
`
const plate={ // щит за бойцами
  vertexShader:'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
  fragmentShader:common+drawing+`void main(){
    px=.75*length(vec2(dFdx(w.x),dFdy(w.y)));if(w.y<0.)discard; // ниже пола щита нет
    vec2 p=w.xy,q=p-from;float r=length(q),a=atan(q.y,q.x);
    float quiet=.34+.66*smoothstep(.9,3.4,min(r,length((p-to)*vec2(1.,.8))));
    vec3 k=draw(p,q,r,a,quiet);float g=mix(glare(p),.78-.018*r*r*.3,even*.75);
    vec3 c=mix(deep*(.1+.5*g),mix(mid,hot*.8,clamp(swap,0.,1.)),clamp(k.x*(.16+.95*g),0.,1.))+hot*(k.y*(.3+.8*g)+.16*g*g);
    c*=(1.-k.z)*(.9+.35*beat);if(kind==20)c=min(c,vec3(.74)); // на ударе фон светлый, но не ярче бойцов: иначе свечение съедает их целиком
    // Фон раскрывается кругом от героя, по краю бежит светлый ободок.
    float open=smoothstep(wipe+.05,wipe-.35,r),rim=smoothstep(.55,0.,abs(r-wipe+.12))*step(.01,wipe)*smoothstep(15.,4.,wipe),cover=open*show;
    gl_FragColor=vec4(c*cover+hot*rim*.8*show,clamp(cover+rim*.5*show,0.,1.));
  }`}
const mirror={ // пол перед щитом: темнеет и ловит его свет, у героя светлее
  vertexShader:plate.vertexShader,
  fragmentShader:common+`
    float hf(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
    float nf(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hf(i),hf(i+vec2(1.,0.)),f.x),mix(hf(i+vec2(0.,1.)),hf(i+1.),f.x),f.y);}
    void main(){
    vec3 v=normalize(w-cameraPosition);v.y=-v.y;v.x+=(nf(w.xz*vec2(3.,22.))-.5)*.05;float k=max(0.,(${BACK}-w.z)/min(v.z,-.05));vec3 h=w+v*k;
    float g=glare(h.xy)*(.4+.6*nf(h.xy*vec2(1.6,.25)+t*.2)),face=pow(1.-clamp(-normalize(w-cameraPosition).y,0.,1.),3.),spot=exp(-dot((w.xz-vec2(from.x,.2))*vec2(.55,.8),(w.xz-vec2(from.x,.2))*vec2(.55,.8)));
    float r=length(w.xz-vec2(from.x,${BACK})),open=smoothstep(wipe+.05,wipe-.6,r)*show;
    vec3 c=(mid*g*(.3+.7*face)+hot*g*g*.12*face)*exp((${BACK}-w.z)*.22);
    gl_FragColor=vec4(c*open,open*mix(.74,.3,spot));
  }`}

/* ---------- таблица знаков для кода и распродажи ---------- */
const letters='{}<>/;=()0147#+%'
const glyphs=()=>{
  const map=texture((c,W,H)=>{
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff'
    ;[...letters].forEach((s,n)=>{c.font=(n===15?'900 118px Unbounded, Arial Black, Arial':'700 112px Menlo, Consolas, monospace');c.fillText(s,(n%4+.5)*W/4,(3-Math.floor(n/4)+.52)*H/4,W/4*.9)})
  },512,512)
  map.colorSpace=T.NoColorSpace;map.anisotropy=1;return map
}

/* ---------- кто сейчас показывает супер ---------- */
const eye=new T.Vector3(),spot=new T.Vector3()
// Где точка сцены видна на щите: сияние стоит за спиной героя, откуда ни смотри.
function onPlate(p,camera,out){eye.setFromMatrixPosition(camera.matrixWorld);const k=(BACK-eye.z)/Math.min(-.5,p.z-eye.z);out.set(eye.x+(p.x-eye.x)*k,eye.y+(p.y-eye.y)*k)}

// step зовут каждый кадр после камеры. power — насколько фон раскрыт 0…1, тема лежит в theme: по ним scene.js красит свет.
export function kulisy(root,calm){
  const all=group(root),shared={deep:{value:new T.Color()},mid:{value:new T.Color()},hot:{value:new T.Color()},from:{value:new T.Vector2()},to:{value:new T.Vector2()}}
  for(const [k,value] of Object.entries({t:0,show:0,wipe:0,side:1,beat:0,even:0,kind:0}))shared[k]={value}
  // Порядок такой: декорации, щит поверх всего нарисованного, потом бойцы. Поэтому стены и мебель, что стоят ближе щита, его не протыкают.
  const paint={blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,depthFunc:T.AlwaysDepth}
  const back=add(all,new T.Mesh(new T.PlaneGeometry(48,24),new T.ShaderMaterial({...plate,...paint,uniforms:{...shared,glyphs:{value:glyphs()}}})),0,6,BACK)
  const floor=add(all,new T.Mesh(new T.PlaneGeometry(48,10),new T.ShaderMaterial({...mirror,...paint,depthWrite:false,uniforms:shared})),0,.012,BACK+5);floor.rotation.x=-Math.PI/2
  back.renderOrder=-2;floor.renderOrder=-3;for(const m of [back,floor]){m.name='кулиса';m.frustumCulled=false;m.castShadow=false}
  const sets=new WeakMap(),hidden=[];let under=null
  // Декорации арены: плотные рисуем раньше щита, прозрачные ближе него на время прячем: лента света из стены за щитом выглядела бы дырой.
  function clearWay(scene){
    if(under===scene)return
    comeBack();under=scene
    if(!sets.has(scene)){
      const solid=[],near=[],box=new T.Box3()
      for(const part of scene.children)if(part!==root)part.traverse(o=>{
        if(!o.material||!o.geometry&&!o.isSprite)return
        if(!o.material.transparent)solid.push(o);else{box.setFromObject(o);if(box.max.z>BACK&&(box.max.y>.15||box.min.z<-2&&box.max.z<0))near.push(o)} // пятна света у самой стены на полу тоже
      })
      sets.set(scene,{solid,near})
    }
    for(const o of sets.get(scene).solid)o.renderOrder-=9
  }
  function comeBack(){
    while(hidden.length)hidden.pop().visible=true
    if(under)for(const o of sets.get(under).solid)o.renderOrder+=9
    under=null
  }
  let who=-1,name='',began=0,open=0,power=0,hits=0,beat=0,flashAt=-9,flashOf=0,flashColor=0xffffff
  const api={
    all,theme:null,get power(){return power},closed:false, // closed — арены за фоном не видно совсем
    // Удар-комикс за спиной соперника: короткий, поэтому только на самых сильных ударах.
    impact(id,color,now){if(calm)return;flashAt=now;flashOf=id;flashColor=color},
    step(g,rigs,camera,dr){
      const now=g.real,hit=now-flashAt<.12&&now>=flashAt
      let next=-1
      if(g.phase==='fight')for(const i of [0,1]){
        const m=g.fighters[i].move,def=m&&themes[m.name]&&moves[m.name];if(!def)continue
        const a=g.time-m.at,held=g.cine?.id===i&&g.real<g.cine.until
        if((held||a<def.hits.at(-1)[0]+(themes[m.name].tail??.16))&&(next<0||held))next=i
      }
      const live=next>=0,m=live?g.fighters[next].move:null,key=live?next+m.name+m.at:''
      if(live&&key!==name){name=key;who=next;began=now;open=hits=0;api.theme=themes[m.name]}
      if(!live&&open<=0)name=''
      open=clamp(open+(live?dr*4.6:-dr*3.6));power=smooth(open)
      if(live){const done=moves[m.name].hits.filter(h=>g.time-m.at>=h[0]).length;if(done>hits)beat=calm?.25:1;hits=done}
      beat*=Math.exp(-dr*6.5)
      while(hidden.length)hidden.pop().visible=true
      // Субару уезжает уже после фона, но всё ещё поверх арены: порядок держим, пока она в кадре.
      all.visible=power>.002||hit;api.closed=false;if(!all.visible){if(rigs.some(r=>r.driving))clearWay(root.parent);else comeBack();return}
      clearWay(root.parent)
      const id=hit?flashOf:who,theme=api.theme,put=(k,v)=>{shared[k].value=v}
      spot.copy(rigs[id].spots.chest());spot.y=Math.max(1.2,spot.y+.35);onPlate(spot,camera,shared.from.value)
      spot.copy(rigs[1-id].spots.chest());spot.y+=.3;onPlate(spot,camera,shared.to.value)
      put('side',id?-1:1);put('beat',beat)
      if(hit){put('kind',kinds.indexOf('impact'));shared.deep.value.set(0x05030a);shared.mid.value.set(flashColor);shared.hot.value.set(0xffffff);put('show',1-smooth((now-flashAt-.07)/.05));put('wipe',30);put('even',.6);put('t',now%60)}
      else{
        put('kind',kinds.indexOf(theme.kind));put('even',theme.even??0);for(const c of ['deep','mid','hot'])shared[c].value.set(theme[c])
        put('t',calm?1.4+.12*(now-began):now-began);put('show',live||calm?power:Math.sqrt(power));put('wipe',calm||!live?30:16*smooth((now-began)/.34))
      }
      api.closed=!hit&&shared.show.value>.95&&shared.wipe.value>9
      if(shared.show.value>.5&&shared.wipe.value>9)for(const o of sets.get(under).near)if(o.visible){o.visible=false;hidden.push(o)}
    }
  }
  return api
}
