// Simulador de «Conquista el tablero». Equipo 0 empieza. Valor siempre desde el equipo 0.
#include <bits/stdc++.h>
#include <thread>
using namespace std; typedef uint64_t U;
static const int VAL[5]={0,3,3,5,9};              // 1 caballo, 2 alfil, 3 torre, 4 dama
static vector<int> rays[64][8]; static U kn[64];
void ini(){int d[8][2]={{1,0},{-1,0},{0,1},{0,-1},{1,1},{1,-1},{-1,1},{-1,-1}};for(int s=0;s<64;s++){int x=s%8,y=s/8;for(int k=0;k<8;k++)for(int i=x+d[k][0],j=y+d[k][1];i>=0&&i<8&&j>=0&&j<8;i+=d[k][0],j+=d[k][1])rays[s][k].push_back(j*8+i);kn[s]=0;for(int a=-2;a<=2;a++)for(int b=-2;b<=2;b++)if(abs(a*b)==2){int i=x+a,j=y+b;if(i>=0&&i<8&&j>=0&&j<8)kn[s]|=1ULL<<(j*8+i);}}}
struct Cfg{int captura=0;/*0 no; 1 comer y después colocar; 2 comer o colocar*/double w=1;int orden=0;/*0 alterno 1 serpiente*/int ultimo=0;/*última captura del equipo 0 al final*/};
struct St{int8_t b[64];U oc,own[2];int8_t mano[2][5];double pts[2];};   // b: tipo; own: de quién
inline U at(const St&s,int q){int t=s.b[q];if(t==1)return kn[q];U r=0;int a=t==2?4:0,z=t==3?4:8;for(int k=a;k<z;k++)for(int c:rays[q][k]){r|=1ULL<<c;if(s.oc>>c&1)break;}return r;}
inline U todo(const St&s,int e){U r=0;for(U p=s.own[e];p;p&=p-1)r|=at(s,__builtin_ctzll(p));return r;}
inline double ev(const St&s,double w){U a=todo(s,0),b=todo(s,1),l=~s.oc;int A=__builtin_popcountll(s.own[0]|(a&~b&l)),B=__builtin_popcountll(s.own[1]|(b&~a&l));return A-B+w*(s.pts[0]-s.pts[1]);}
inline void come(St&s,int e,int de,int a){s.pts[e]+=VAL[s.b[a]];s.own[!e]&=~(1ULL<<a);s.own[e]&=~(1ULL<<de);s.own[e]|=1ULL<<a;s.b[a]=s.b[de];s.b[de]=0;s.oc=s.own[0]|s.own[1];}
inline void pon(St&s,int e,int t,int q){s.b[q]=t;s.own[e]|=1ULL<<q;s.oc|=1ULL<<q;s.mano[e][t]--;}
// cadena en la casilla q: le toca decidir a e, que puede comer o parar. Devuelve el valor y deja el estado final
double cadena(St&s,int e,int q,double w,int*n){double sg=e?-1:1,mejor=sg*ev(s,w);St fin=s;int nn=0;U yo=s.own[e];unsigned vistos=0;for(U p=yo;p;p&=p-1){int d=__builtin_ctzll(p);if(!(at(s,d)>>q&1))continue;St t=s;come(t,e,d,q);int k=0;double v=sg*cadena(t,!e,q,w,&k);if(v>mejor+1e-9){mejor=v;fin=t;nn=k+1;}}s=fin;*n=nn;return sg*mejor;}
// mejor captura de e (o ninguna). miope: solo mira lo que gana al comer
double captura(St&s,int e,double w,bool miope,int*n){double sg=e?-1:1,mejor=sg*ev(s,w);St fin=s;*n=0;U riv=s.own[!e]&todo(s,e);for(U r=riv;r;r&=r-1){int q=__builtin_ctzll(r);for(U p=s.own[e];p;p&=p-1){int d=__builtin_ctzll(p);if(!(at(s,d)>>q&1))continue;St t=s;come(t,e,d,q);double v0=sg*ev(t,w);int k=0;double v=sg*cadena(t,!e,q,w,&k);if(miope)v=v0;if(v>mejor+1e-9){mejor=v;fin=t;*n=k+1;}}}s=fin;return sg*mejor;}
struct Jug{int tipo;/*0 azar 1 principiante 2 cuidadoso 3 experto*/double ruido;double desp=0;/*parte de los turnos en que no mira si le pueden comer*/};
typedef mt19937_64 R;
void coloca(St&s,int e,const Jug&j,const Cfg&c,R&r,double*valor=nullptr,St*o=nullptr){double sg=e?-1:1;normal_distribution<double> g(0,1);bool ciego=j.tipo==1||(j.desp>0&&uniform_real_distribution<double>(0,1)(r)<j.desp);struct Op{double v;int t,q;};vector<Op> ops;for(int t=1;t<5;t++)if(s.mano[e][t])for(int q=0;q<64;q++)if(!(s.oc>>q&1)){if(j.tipo==0){ops.push_back({(double)(r()>>12),t,q});continue;}St x=s;pon(x,e,t,q);double v;if(!ciego&&c.captura){int n;v=captura(x,!e,c.w,false,&n);}else v=ev(x,c.w);
    ops.push_back({sg*v-(t==4?0:0)+(j.ruido?j.ruido*g(r):0),t,q});}
  if(ops.empty())return;shuffle(ops.begin(),ops.end(),r);
  if(j.tipo==3){size_t K=min<size_t>(10,ops.size());partial_sort(ops.begin(),ops.begin()+K,ops.end(),[](auto&a,auto&b){return a.v>b.v;});double mj=-1e9;Op m=ops[0];bool hay=false;for(int t=1;t<5;t++)hay|=s.mano[!e][t]>0;if(hay)for(size_t i=0;i<K;i++){St x=s;pon(x,e,ops[i].t,ops[i].q);int n;if(c.captura)captura(x,!e,c.w,false,&n);double pe=1e9;for(int t=1;t<5;t++)if(x.mano[!e][t])for(int q=0;q<64;q++)if(!(x.oc>>q&1)){St y=x;pon(y,!e,t,q);pe=min(pe,sg*ev(y,c.w));}if(pe+1e-9>mj){mj=pe;m=ops[i];}}pon(s,e,m.t,m.q);return;}
  auto m=*max_element(ops.begin(),ops.end(),[](auto&a,auto&b){return a.v<b.v;});pon(s,e,m.t,m.q);}
struct Res{long n=0,g0=0,emp=0,cap=0,cad=0,cadmax=0,concap=0,vuelcos=0,remonta=0,cambioFinal=0,turnos=0,giro=0;double dif=0,dif2=0,abs=0,terr=0,disp=0,ptsC=0;map<int,long> h;void mas(const Res&o){n+=o.n;g0+=o.g0;emp+=o.emp;cap+=o.cap;cad+=o.cad;cadmax=max(cadmax,o.cadmax);concap+=o.concap;vuelcos+=o.vuelcos;remonta+=o.remonta;cambioFinal+=o.cambioFinal;turnos+=o.turnos;giro+=o.giro;dif+=o.dif;dif2+=o.dif2;abs+=o.abs;ptsC+=o.ptsC;for(auto&x:o.h)h[x.first]+=x.second;}};
void partida(const Cfg&c,const Jug j[2],R&r,Res&z){St s;memset(&s,0,sizeof s);for(int e=0;e<2;e++){s.mano[e][1]=2;s.mano[e][2]=2;s.mano[e][3]=2;s.mano[e][4]=1;}
  int nc=0,lid=0,vu=0;double pen=0,ant=0;auto quedan=[&](int e){int k=0;for(int t=1;t<5;t++)k+=s.mano[e][t];return k;};int T=0;
  auto comer=[&](int e,bool deb){if(j[e].tipo==0)return false;int n;St x=s;captura(x,e,c.w,j[e].tipo==1,&n);if(!n)return false;s=x;nc++;z.cap+=n;z.cad++;z.cadmax=max<long>(z.cadmax,n);return true;};
  if(c.captura==2){int e=0,pas=0;while((quedan(0)||quedan(1))&&T<60){int n;St x=s;bool hecho=false;ant=ev(s,c.w);if(j[e].tipo){double sg=e?-1:1;captura(x,e,c.w,j[e].tipo==1,&n);double vc=n?sg*ev(x,c.w):-1e9;if(quedan(e)){St y=s;coloca(y,e,j[e],c,r);int k;St y2=y;double vp=sg*(j[e].tipo>=2?captura(y2,!e,c.w,false,&k):ev(y,c.w));if(n&&vc>vp){s=x;nc++;z.cap+=n;z.cad++;z.cadmax=max<long>(z.cadmax,n);}else s=y;hecho=true;}else if(n){s=x;nc++;z.cap+=n;z.cad++;hecho=true;}}else if(quedan(e))coloca(s,e,j[e],c,r);T++;double v=ev(s,c.w);int l=v>0?1:v<0?-1:lid;if(lid&&l!=lid)vu++;lid=l;e=!e;}}
  else for(int i=0;i<14;i++){int e=c.orden==0?i%2:(i%4==1||i%4==2);if(i==13)ant=ev(s,c.w);if(i==10)pen=ev(s,c.w);if(c.captura==1)comer(e,true);coloca(s,e,j[e],c,r);T++;double v=ev(s,c.w);int l=v>0?1:v<0?-1:lid;if(lid&&l!=lid)vu++;lid=l;}
  double antB=ev(s,c.w);if(c.captura==3){int pas=0;for(int k=0;pas<2&&k<c.ultimo*2;k++)pas=comer(k%2,true)?0:pas+1;double f=ev(s,c.w);z.giro+=antB*f<=0&&antB!=f;}
  if(c.captura==1&&c.ultimo){for(int k=0;k<c.ultimo;k++)comer(k%2,true);}
  double v=ev(s,c.w);z.n++;z.turnos+=T;z.g0+=v>0;z.emp+=v==0;z.dif+=v;z.dif2+=v*v;z.abs+=fabs(v);z.vuelcos+=vu;z.concap+=nc>0;z.remonta+=pen*v<0;z.cambioFinal+=ant*v<=0&&ant!=v;z.ptsC+=s.pts[0]+s.pts[1];z.h[(int)floor(v)]++;}
Res corre(Cfg c,Jug a,Jug b,double seg){int H=max(1u,thread::hardware_concurrency());vector<Res> v(H);vector<thread> t;for(int i=0;i<H;i++)t.emplace_back([&,i]{R r(12345+i*977);Jug j[2]={a,b};auto t0=chrono::steady_clock::now();while(chrono::duration<double>(chrono::steady_clock::now()-t0).count()<seg&&v[i].n<20000/H)partida(c,j,r,v[i]);});for(auto&x:t)x.join();Res z;for(auto&x:v)z.mas(x);return z;}
void fila(string n,const Res&z){double N=z.n,p=(z.g0+z.emp/2.)/N,m=z.dif/N;printf("%-44s n=%6ld | gana 1º %4.1f%% ±%.1f emp %4.1f%% | dif media %+5.1f |margen| %4.1f | vuelcos %.1f, lider tras turno 10 pierde %2.0f%%, ultimo turno cambia %2.0f%% | capturas/partida %.2f, cadenas %.2f (larga %ld) con alguna %2.0f%% | la batalla cambia el ganador %2.0f%%\n",n.c_str(),z.n,100*p,196*sqrt(p*(1-p)/N),100*z.emp/N,m,z.abs/N,z.vuelcos/N,100*z.remonta/N,100*z.cambioFinal/N,z.cap/N,z.cad/N,z.cadmax,100*z.concap/N,100*z.giro/N);fflush(stdout);}
int main(int ac,char**av){ini();string q=ac>1?av[1]:"a";double sg=ac>2?atof(av[2]):2.5;Jug az{0,0},pr{1,3},pr6{1,6},cu{2,2},cu0{2,0.3},ex{3,0.5},de{2,4,0.5},de2{2,3,0.25};
 vector<pair<string,Jug>> js={{"azar",az},{"principiantes",pr},{"despistados (1 de 2 turnos)",de},{"despistados (1 de 4 turnos)",de2},{"cuidadosos",cu},{"casi perfectos a 1 turno",cu0},{"expertos (2 turnos)",ex}};
 if(q=="a")for(int cap=0;cap<3;cap++)for(auto&x:js){Cfg c;c.captura=cap;fila((cap==0?"SIN comer · ":cap==1?"COMER y colocar · ":"COMER o colocar · ")+x.first,corre(c,x.second,x.second,sg));}
 if(q=="b")for(int u=0;u<3;u++)for(int o=0;o<2;o++)for(auto&x:js){if(x.first=="azar")continue;Cfg c;c.captura=u?1:0;c.orden=o;c.ultimo=u==2?1:0;fila(string(u==0?"sin comer":u==1?"comer+colocar":"comer+col+captura final 1º")+(o?" · serpiente · ":" · alterno · ")+x.first,corre(c,x.second,x.second,sg));}
 if(q=="c")for(double w:{0.,.5,1.,2.})for(auto&x:js){if(x.first=="azar"||x.first=="principiantes")continue;Cfg c;c.captura=1;c.w=w;Res z=corre(c,x.second,x.second,sg);fila("comer+colocar, valor x"+to_string(w).substr(0,3)+" · "+x.first,z);printf("     puntos por capturas entre los dos: %.1f\n",z.ptsC/z.n);}
 if(q=="d")for(int cap=0;cap<2;cap++){Cfg c;c.captura=cap;for(auto&p:vector<pair<string,pair<Jug,Jug>>>{{"cuidadoso empieza vs principiante",{cu,pr}},{"principiante empieza vs cuidadoso",{pr,cu}},{"experto empieza vs cuidadoso",{ex,cu}},{"cuidadoso empieza vs experto",{cu,ex}},{"principiante empieza vs azar",{pr,az}}})fila(string(cap?"CON comer · ":"SIN comer · ")+p.first,corre(c,p.second.first,p.second.second,sg));}
 if(q=="e")for(int m:{1,2,20})for(auto&x:js){if(x.first=="azar")continue;Cfg c;c.captura=3;c.ultimo=m;fila("BATALLA FINAL, max "+to_string(m)+" por equipo · "+x.first,corre(c,x.second,x.second,sg));}
 
 auto pos=[&](vector<pair<string,int>> a,vector<pair<string,int>> b){St s;memset(&s,0,sizeof s);int e=0;for(auto*v:{&a,&b}){for(auto&x:*v){int q=(x.first[1]-'1')*8+x.first[0]-'a';s.mano[e][x.second]=1;pon(s,e,x.second,q);}e++;}return s;};
 if(q=="t"){St s=pos({{"d5",1},{"b3",4},{"f1",3},{"c6",2},{"h4",1}},{{"g7",4},{"e8",3},{"a5",1},{"f4",2}});printf("boceto 20-23 => %g\n",ev(s,1));
  auto pr=[&](const char*n,St s,int e){int k;St x=s;double a=ev(s,1);captura(x,e,1,false,&k);printf("%s: antes %g, comidas %d, puntos %g-%g, despues %g\n",n,a,k,x.pts[0],x.pts[1],ev(x,1));};
  pr("torre ve dama sin defensa (1 comida, 9-0)",pos({{"a1",3}},{{"a8",4}}),0);
  pr("torre ve dama defendida por torre (2 comidas, 9-5)",pos({{"a1",3}},{{"a8",4},{"h8",3}}),0);
  pr("dama ve caballo defendido por torre (no compensa: 0)",pos({{"d1",4}},{{"d8",1},{"h8",3}}),0);
  pr("dos torres en fila contra caballo defendido por torre (cadena)",pos({{"a1",3},{"a2",3}},{{"a8",1},{"h8",3}}),0);}
 if(q=="f")for(double w:{.5,1.})for(auto&x:js){if(x.first=="azar")continue;Cfg c;c.captura=3;c.ultimo=2;c.w=w;Res z=corre(c,x.second,x.second,sg);fila("BATALLA 2+2, valor x"+to_string(w).substr(0,3)+" "+x.first,z);printf("     puntos por comer, entre los dos: %.1f\n",z.ptsC/z.n);}
 if(q=="g"){Cfg c;c.captura=3;c.ultimo=2;for(auto&p:vector<pair<string,pair<Jug,Jug>>>{{"cuidadoso empieza vs principiante",{cu,pr}},{"principiante empieza vs cuidadoso",{pr,cu}},{"despistado empieza vs cuidadoso",{de,cu}},{"cuidadoso empieza vs despistado",{cu,de}}})fila("BATALLA 2+2 "+p.first,corre(c,p.second.first,p.second.second,sg));}
}
