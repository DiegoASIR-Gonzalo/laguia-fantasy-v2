#!/usr/bin/env python3
"""Tarjetas visuales de LAGUÍA para avisos del Fantasy.

Uso:
  python3 scripts/tarjetas.py muestras [carpeta]   Genera una muestra de cada estilo (6 PNG).
  python3 scripts/tarjetas.py elegir <estilo>       Guarda el estilo elegido por el usuario.
  python3 scripts/tarjetas.py estilo                Muestra el estilo guardado (o "ninguno").
  python3 scripts/tarjetas.py tarjeta datos.json [salida.png]
                                                    Genera una tarjeta con el estilo guardado.

Estilos: cromo, programa, arcade, duotono, ticket, teletexto.
El estilo elegido se guarda en ~/.config/laguia/estilo.json y no cambia solo:
solo cambia si el usuario pide otro con `elegir`.

datos.json: {"tag","name","team","big","rows":[[clave,valor],...],"foot",
             "saldoAntes": saldo antes, "saldoDespues": saldo después,
             "image": url foto jugador, "badge": url escudo,
             "image2": url segundo jugador (opcional), "badge2": url (opcional)}
Saldo antes y después van en TODAS las tarjetas, sea cual sea el tema:
si no hay operación, saldoAntes = saldoDespues = saldo actual.
Aceptan número (18143094) o texto ya formateado ("18.143.094 €").
Los estilos retro (teletexto, arcade, programa) usan Monocraft, la fuente
tipo Minecraft (OFL, en scripts/fonts/); si falta, cae a DejaVu Mono.
Las URLs de foto y escudo salen del JSON del CLI (catalogoJugadores[].image
y equipos[].badgeColor). Si faltan o fallan, la tarjeta sale con iniciales.
Requiere Pillow (pip install pillow).
"""
from PIL import Image, ImageDraw, ImageFont
import os, sys, json, urllib.request, io, datetime
FONTS=os.path.join(os.path.dirname(os.path.abspath(__file__)),'fonts')
CONFIG=os.path.expanduser('~/.config/laguia/estilo.json')
ESTILOS=['cromo','programa','arcade','duotono','ticket','teletexto']
def F(s,k='sansb'):
    paths={'sans':'/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf','sansb':'/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','serif':'/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf','serifb':'/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf','mono':'/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf','monob':'/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf','craft':os.path.join(FONTS,'Monocraft.otf'),'craftb':os.path.join(FONTS,'Monocraft-Bold.otf')}
    try: return ImageFont.truetype(paths[k],s)
    except Exception: return ImageFont.truetype(paths['monob' if k.endswith('b') else 'mono'],s)
def _eur(v):
    if v is None: return None
    if isinstance(v,(int,float)): return f'{int(round(v)):,}'.replace(',','.')+' €'
    return str(v)
def saldos(d):
    a,dd=_eur(d.get('saldoAntes')),_eur(d.get('saldoDespues'))
    if a is None and dd is None: return None
    return (a or dd, dd or a)
def saldo_linea(sal):
    return f'SALDO {sal[0]} → {sal[1]}' if sal else ''
W,H=1080,1350
_cache={}
def _img(url):
    if not url: return None
    if url in _cache: return _cache[url]
    try:
        req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
        data=urllib.request.urlopen(req,timeout=15).read()
        im=Image.open(io.BytesIO(data)).convert('RGBA')
    except Exception:
        im=None
    _cache[url]=im;return im
def _initials(name):
    return ''.join(w[0] for w in name.replace('.','').split()[:2]).upper() or '?'
def _placeholder(name,w=600):
    im=Image.new('RGBA',(w,w),(0,0,0,0));d=ImageDraw.Draw(im)
    d.ellipse([w//4,w//6,3*w//4,2*w//3],fill=(255,255,255,60))
    d.text((w//2,w//2-40),_initials(name),font=F(w//4),fill=(255,255,255,200),anchor='mm')
    return im
CURRENT={}
def P(pid):
    url=CURRENT.get('image' if pid==CURRENT.get('pid') else 'image2')
    return _img(url) or _placeholder(CURRENT.get('name','?'))
def B(pid):
    url=CURRENT.get('badge' if pid==CURRENT.get('pid') else 'badge2')
    return _img(url) or _placeholder(CURRENT.get('team','?'),300)
def paste(img,im,x,y,w):
    r=im.resize((w,int(w*im.height/im.width)));img.paste(r,(x,y),r);return r
def fit(d,text,size,maxw,k='sansb'):
    while d.textlength(text,font=F(size,k))>maxw and size>24: size-=4
    return size

def players(img,s,x,y,w):
    paste(img,P(s[6]),x,y,w)
    if s[7]: paste(img,P(s[7]),x+w-90,y+40,w-60)
def badge(img,s,x,y,w):
    b=B(s[6]).resize((w,w));img.paste(b,(x,y),b)
def cromo(s,fn):
    tag,name,team,big,rows,foot,pid,pid2,sal=s
    img=Image.new('RGB',(W,H),(245,240,225));d=ImageDraw.Draw(img)
    d.rounded_rectangle([50,50,1030,1300],radius=40,fill=(255,252,245),outline=(200,170,90),width=6)
    d.rectangle([90,90,990,720],fill=(180,20,40));players(img,s,240,110,600);badge(img,s,110,520,170)
    d=ImageDraw.Draw(img)
    d.text((540,755),name.upper(),font=F(fit(d,name.upper(),84,880)),fill=(25,25,30),anchor='ma')
    d.text((540,855),team.upper(),font=F(fit(d,team.upper(),36,880)),fill=(150,130,80),anchor='ma')
    d.text((540,915),big,font=F(fit(d,big,64,880)),fill=(180,20,40),anchor='ma')
    d.line([140,1010,940,1010],fill=(220,205,170),width=3)
    for i,(k,v) in enumerate(rows[:3]):
        x=150+i*285;d.text((x,1040),k,font=F(25),fill=(150,140,110));d.text((x,1080),v,font=F(fit(d,v,42,270)),fill=(25,25,30))
    if sal: d.text((540,1128),saldo_linea(sal),font=F(fit(d,saldo_linea(sal),34,880),'mono'),fill=(120,100,60),anchor='ma')
    d.rounded_rectangle([140,1175,940,1265],radius=24,fill=(180,20,40))
    d.text((540,1220),tag,font=F(38),fill='white',anchor='mm');img.save(fn)
def programa(s,fn):
    tag,name,team,big,rows,foot,pid,pid2,sal=s
    img=Image.new('RGB',(W,H),(238,226,200));d=ImageDraw.Draw(img)
    for i in range(0,W,54): d.line([(i,0),(i,H)],fill=(232,218,188),width=2)
    d.rectangle([0,0,W,170],fill=(140,20,35))
    d.text((540,42),'PROGRAMA OFICIAL',font=F(38,'craft'),fill=(245,230,200),anchor='ma')
    d.text((540,92),'LAGUÍA · 1 ASIR',font=F(54,'serifb'),fill='white',anchor='ma')
    players(img,s,270,200,540);badge(img,s,90,240,180)
    d=ImageDraw.Draw(img)
    d.text((540,780),name,font=F(fit(d,name,100,920,'serifb'),'serifb'),fill=(60,35,20),anchor='ma')
    d.text((540,900),team,font=F(fit(d,team,40,920,'serif'),'serif'),fill=(110,85,60),anchor='ma')
    d.line([180,975,900,975],fill=(140,20,35),width=4)
    d.text((540,1010),big,font=F(fit(d,big,56,920,'serifb'),'serifb'),fill=(60,35,20),anchor='ma')
    d.text((540,1095),' · '.join(f'{k.title()} {v}' for k,v in rows[:2]),font=F(36,'serif'),fill=(110,85,60),anchor='ma')
    if sal: d.text((540,1145),saldo_linea(sal),font=F(fit(d,saldo_linea(sal),36,920,'craft'),'craft'),fill=(60,35,20),anchor='ma')
    d.text((540,1215),tag,font=F(36,'craft'),fill=(140,20,35),anchor='ma');img.save(fn)
def arcade(s,fn):
    tag,name,team,big,rows,foot,pid,pid2,sal=s
    img=Image.new('RGB',(W,H),(8,6,24));d=ImageDraw.Draw(img,'RGBA')
    for y in range(0,H,6): d.line([(0,y),(W,y)],fill=(255,255,255,10))
    d.rounded_rectangle([60,60,1020,1290],radius=36,outline=(0,255,220),width=4)
    d.text((100,100),'LAGUÍA_ARCADE',font=F(40,'craftb'),fill=(0,255,220))
    d.text((980,100),tag[:14],font=F(36,'craftb'),fill=(255,255,0),anchor='ra')
    players(img,s,270,180,540);badge(img,s,110,210,150)
    d=ImageDraw.Draw(img,'RGBA')
    d.text((540,760),name.upper(),font=F(fit(d,name.upper(),88,880,'craftb'),'craftb'),fill=(255,0,200),anchor='ma')
    d.text((540,875),team.upper(),font=F(fit(d,team.upper(),36,880,'craftb'),'craftb'),fill=(0,255,220),anchor='ma')
    d.text((540,950),big.upper(),font=F(fit(d,big.upper(),56,880,'craftb'),'craftb'),fill=(255,255,0),anchor='ma')
    d.text((540,1060),'  '.join(v for k,v in rows[:3]),font=F(fit(d,'  '.join(v for k,v in rows[:3]),38,880,'craftb'),'craftb'),fill='white',anchor='ma')
    if sal: d.text((540,1125),saldo_linea(sal),font=F(fit(d,saldo_linea(sal),36,880,'craftb'),'craftb'),fill=(0,255,140),anchor='ma')
    d.text((540,1195),foot.upper(),font=F(fit(d,foot.upper(),38,880,'craftb'),'craftb'),fill=(0,255,220),anchor='ma');img.save(fn)
def duotono(s,fn):
    tag,name,team,big,rows,foot,pid,pid2,sal=s
    img=Image.new('RGB',(W,H),(15,15,20));d=ImageDraw.Draw(img)
    d.polygon([(0,0),(W,0),(W,500),(0,800)],fill=(200,16,46))
    players(img,s,360,30,680);badge(img,s,70,80,170)
    d=ImageDraw.Draw(img)
    word=name.split()[-1].upper()
    d.text((60,675),word,font=F(fit(d,word,185,960)),fill='white')
    d.text((65,885),tag+' · '+team.upper(),font=F(fit(d,tag+' · '+team.upper(),42,950)),fill=(255,196,64))
    d.text((65,945),big,font=F(fit(d,big,72,950)),fill='white')
    y=1025
    for k,v in rows[:3]:
        d.text((65,y),k,font=F(29,'mono'),fill=(150,150,165));d.text((1015,y-8),v,font=F(44),fill='white',anchor='ra');y+=72
    if sal:
        d.line([65,1252,1015,1252],fill=(70,70,85),width=2)
        d.text((65,1270),saldo_linea(sal),font=F(fit(d,saldo_linea(sal),40,950,'mono'),'mono'),fill=(255,196,64))
    img.save(fn)
def ticket(s,fn):
    tag,name,team,big,rows,foot,pid,pid2,sal=s
    img=Image.new('RGB',(W,H),(230,232,238));d=ImageDraw.Draw(img)
    d.rounded_rectangle([60,110,1020,1240],radius=36,fill=(255,255,255))
    d.rectangle([60,110,1020,290],fill=(20,40,90))
    d.text((110,150),'LAGUÍA AIRLINES',font=F(44),fill='white')
    d.text((110,215),tag.title(),font=F(36,'sans'),fill=(180,200,240))
    players(img,s,90,330,420);badge(img,s,560,350,140)
    d=ImageDraw.Draw(img)
    d.text((730,380),team.split('·')[0].strip().upper()[:16],font=F(42),fill=(20,40,90))
    d.text((560,525),name.upper(),font=F(fit(d,name.upper(),66,440)),fill=(20,20,30))
    d.text((560,615),big,font=F(fit(d,big,44,440)),fill=(20,40,90))
    d.line([110,810,970,810],fill=(220,222,230),width=3)
    for i,(k,v) in enumerate(rows[:3]):
        x=110+i*300;d.text((x,850),k,font=F(26),fill=(150,155,170));d.text((x,895),v,font=F(fit(d,v,46,285)),fill=(20,20,30))
    if sal: d.text((540,965),saldo_linea(sal),font=F(fit(d,saldo_linea(sal),38,880,'mono'),'mono'),fill=(20,40,90),anchor='ma')
    for x in range(110,970,18): d.rectangle([x,1035,x+8,1115],fill=(30,30,40))
    d.text((540,1145),foot.upper(),font=F(fit(d,foot.upper(),34,880,'mono'),'mono'),fill=(120,125,140),anchor='ma');img.save(fn)
def tele(s,fn):
    tag,name,team,big,rows,foot,pid,pid2,sal=s
    img=Image.new('RGB',(W,H),(0,0,20));d=ImageDraw.Draw(img)
    d.rectangle([0,0,W,110],fill=(0,0,170));d.text((50,28),'LAGUÍA  p.313',font=F(52,'craftb'),fill=(255,255,0))
    _hoy=datetime.date.today();_mes=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'][_hoy.month-1]
    d.text((1030,34),f'{_hoy.day} {_mes}',font=F(44,'craft'),fill='white',anchor='ra')
    d.rectangle([0,110,W,190],fill=(200,0,0));d.text((50,128),tag,font=F(fit(d,tag,46,940,'craftb'),'craftb'),fill='white')
    pix=P(pid).resize((48,48),Image.NEAREST).resize((400,400),Image.NEAREST)
    bg=Image.new('RGBA',(400,400),(0,0,90,255));bg.alpha_composite(pix);img.paste(bg,(60,230))
    if pid2:
        pix2=P(pid2).resize((40,40),Image.NEAREST).resize((300,300),Image.NEAREST)
        bg2=Image.new('RGBA',(300,300),(90,0,0,255));bg2.alpha_composite(pix2);img.paste(bg2,(420,330))
    bpix=B(pid).resize((24,24),Image.NEAREST).resize((130,130),Image.NEAREST);img.paste(bpix,(890,500),bpix)
    d=ImageDraw.Draw(img)
    d.text((500,255),name.upper(),font=F(fit(d,name.upper(),54,500,'craftb'),'craftb'),fill=(0,255,255))
    d.text((500,335),team.upper(),font=F(fit(d,team.upper(),38,500,'craft'),'craft'),fill='white')
    d.text((500,400),big.upper(),font=F(fit(d,big.upper(),48,500,'craftb'),'craftb'),fill=(255,255,0))
    filas=[(k,v) for k,v in rows if k or v]
    if sal: filas+=[('SALDO ANTES',sal[0]),('SALDO DESPUÉS',sal[1])]
    y=665;paso=82 if len(filas)>4 else 98;cols=[(255,255,255),(0,255,0),(255,0,255),(255,160,0)]
    for i,(k,v) in enumerate(filas[:6]):
        es_saldo=k.startswith('SALDO')
        d.text((60,y),k,font=F(40,'craft'),fill=(255,255,0) if es_saldo else (160,160,200))
        d.text((1020,y),v.upper(),font=F(fit(d,v.upper(),44,600,'craftb'),'craftb'),fill=(255,255,0) if es_saldo else cols[i%4],anchor='ra');y+=paso
    d.rectangle([50,1215,1030,1305],fill=(0,0,170))
    d.text((540,1260),foot.upper(),font=F(fit(d,foot.upper(),38,900,'craftb'),'craftb'),fill=(255,255,0),anchor='mm');img.save(fn)

FUNCS={'cromo':cromo,'programa':programa,'arcade':arcade,'duotono':duotono,'ticket':ticket,'teletexto':tele}
def to_tuple(d):
    CURRENT.clear();CURRENT.update(d);CURRENT['pid']=1
    rows=[tuple(r) for r in d.get('rows',[])][:4]
    while len(rows)<4: rows.append(('',''))
    return (d.get('tag','LAGUÍA'),d.get('name',''),d.get('team',''),d.get('big',''),rows,d.get('foot',''),1,2 if d.get('image2') else None,saldos(d))
def estilo_guardado():
    try: return json.load(open(CONFIG)).get('estilo')
    except Exception: return None
MUESTRA={"tag":"CLAUSULAZO","name":"V. Rosier","team":"Osasuna · de Luis-_-Enrique","big":"5.000.000 €",
"rows":[["VALOR","2.415.283 € ↑"],["MEDIA","5,25"],["LIBRE","MAR 16:56"],["POSICIÓN","3º · 428 PTS"]],
"saldoAntes":18143094,"saldoDespues":13143094,
"foot":"¿Lo clausulo? Espero tu sí",
"image":"https://assets-fantasy.llt-services.com/players/t450/p2559/256x256/p2559_t450_1_001_000.png",
"badge":"https://assets-fantasy.llt-services.com/teambadge/t450/color/t450_c-a-osasuna.png"}
if __name__=='__main__':
    cmd=sys.argv[1] if len(sys.argv)>1 else 'ayuda'
    if cmd=='muestras':
        out=sys.argv[2] if len(sys.argv)>2 else 'tarjetas-muestra';os.makedirs(out,exist_ok=True)
        for e in ESTILOS: FUNCS[e](to_tuple(MUESTRA),os.path.join(out,f'muestra-{e}.png'))
        print(out)
    elif cmd=='elegir':
        e=sys.argv[2].lower()
        if e not in ESTILOS: print('Estilos:',', '.join(ESTILOS));sys.exit(1)
        os.makedirs(os.path.dirname(CONFIG),exist_ok=True)
        json.dump({'estilo':e},open(CONFIG,'w'));print(e)
    elif cmd=='estilo':
        print(estilo_guardado() or 'ninguno')
    elif cmd=='tarjeta':
        datos=json.load(open(sys.argv[2]));salida=sys.argv[3] if len(sys.argv)>3 else 'tarjeta.png'
        e=datos.get('estilo') or estilo_guardado()
        if not e: print('sin-estilo');sys.exit(2)
        FUNCS[e](to_tuple(datos),salida);print(salida)
    else:
        print(__doc__)
