import hashlib, os, subprocess, time, json, urllib.request, tempfile, shutil
from pathlib import Path
from functools import lru_cache
# psycopg is only required for queue persistence.

root = Path('/entrada')
types = {'.jpg','.jpeg','.png','.pdf','.wav','.mp3','.m4a','.ogg'}
limit = 10_000_000

@lru_cache(1)
def model():
    from faster_whisper import WhisperModel
    return WhisperModel(os.getenv('WHISPER_MODEL','tiny'),device='cpu',compute_type='int8')

def run(*cmd):
    return subprocess.check_output(cmd, text=True, timeout=90, stderr=subprocess.DEVNULL)

def ocr(path):
    return run('tesseract',str(path),'stdout','-l','por')

def extract(path):
    if path.suffix == '.pdf':
        with tempfile.TemporaryDirectory() as d:
            pages = int(next(x.split(':')[1] for x in run('pdfinfo',str(path)).splitlines() if x.startswith('Pages:')))
            out = []
            for i in range(1,min(pages,5)+1):
                text = run('pdftotext','-f',str(i),'-l',str(i),str(path),'-')
                if not text.strip():
                    run('pdftoppm','-f',str(i),'-l',str(i),'-scale-to','1800','-singlefile','-png',str(path),d+'/page')
                    text = ocr(d+'/page.png')
                out.append(text)
            return 'pdf','\n'.join(out),pages>5
    if path.suffix in {'.png','.jpeg','.jpg'}:
        return 'ocr',ocr(path),False
    segments,info=model().transcribe(str(path),language='pt')
    if info.duration>180:
        raise ValueError('duration')
    return 'audio',' '.join(s.text for s in segments),False

def telegram():
    token,user=os.getenv('TELEGRAM_TOKEN'),os.getenv('TELEGRAM_USER')
    if not (token and user):
        return
    def api(route):
        with urllib.request.urlopen('https://api.telegram.org/bot'+token+'/'+route,timeout=15) as r:
            return json.load(r)['result']
    cursor=root/'.offset'
    for event in api('getUpdates?limit=10&offset='+str(int(cursor.read_text()) if cursor.exists() else 0)):
        m=event.get('message',{})
        if m.get('chat',{}).get('type')=='private' and str(m.get('from',{}).get('id'))==user:
            media=m.get('document') or m.get('voice') or m.get('audio') or m.get('photo',[{}])[-1]
            if media.get('file_size',limit+1)<=limit:
                path=api('getFile?file_id='+media['file_id'])['file_path']
                ext=Path(path).suffix.lower()
                if ext in types or ext=='.oga':
                    with urllib.request.urlopen('https://api.telegram.org/file/bot'+token+'/'+path,timeout=20) as r:
                        data=r.read(limit+1)
                    if len(data)<=limit:
                        (root/(str(event['update_id'])+('.ogg' if ext=='.oga' else ext))).write_bytes(data)
        cursor.write_text(str(event['update_id']+1))

def process(p):
    import psycopg
    if p.stat().st_size>limit or p.suffix.lower() not in types:
        p.replace(root/'rejeitados'/p.name)
        return
    key=hashlib.sha256(p.read_bytes()).hexdigest()
    target=root/'processados'/(key+p.suffix.lower())
    with psycopg.connect('host=postgres dbname=finance user=finance',autocommit=True) as db:
        if db.execute('SELECT 1 FROM fila WHERE id=%s',(key,)).fetchone():
            p.replace(root/'duplicados'/target.name)
            return
        shutil.copyfile(p,target)
        for attempt in range(3):
            try:
                kind,text,cut=extract(target)
                break
            except Exception as exc:
                print('Extração',key[:8],type(exc).__name__)
                time.sleep(2**attempt)
        else:
            target.unlink()
            p.replace(root/'rejeitados'/target.name)
            db.execute("INSERT INTO fila(id,origem,texto,estado) VALUES (%s,'arquivo','','erro') ON CONFLICT DO NOTHING",(key,))
            return
        db.execute("""INSERT INTO fila(id,origem,texto,arquivo,truncado,estado)
            VALUES (%s,%s,%s,%s,%s,'recebido') ON CONFLICT DO NOTHING""",
            (key,kind,text[:4000].replace(chr(0),''),target.name,cut or len(text)>4000))
        p.unlink()

if __name__=='__main__':
    for folder in ['processados','rejeitados','duplicados']:
        (root/folder).mkdir(exist_ok=True,parents=True)
    while True:
        try:
            telegram()
        except Exception as exc:
            print('Telegram',type(exc).__name__)
        for p in sorted(root.iterdir()):
            if p.name.startswith('.') or p.is_symlink() or not p.is_file():
                continue
            try:
                if time.time()-p.stat().st_mtime>3:
                    process(p)
            except Exception as exc:
                print('Entrada',type(exc).__name__)
        time.sleep(15)
