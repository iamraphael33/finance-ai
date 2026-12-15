import hashlib,os,subprocess,time
from pathlib import Path
from functools import lru_cache

@lru_cache(1)
def model():
    from faster_whisper import WhisperModel
    return WhisperModel(os.getenv('WHISPER_MODEL','tiny'),device='cpu',compute_type='int8')

def extract(p,lang='por'):
    if p.suffix.lower() in ['.png','.jpg','.jpeg']:
        return 'ocr',subprocess.check_output(['tesseract',str(p),'stdout','-l',lang],text=True,timeout=90)
    segments,_=model().transcribe(str(p),language='pt')
    return 'audio',' '.join(s.text for s in segments)

def main():
    import psycopg
    while True:
        for p in sorted(Path('/entrada').iterdir()):
            if p.is_symlink() or not p.is_file() or p.suffix.lower() not in ['.png','.jpeg','.jpg','.wav','.mp3','.m4a']:
                continue
            try:
                if p.stat().st_size>10_000_000:
                    print('Arquivo acima de 10 MB')
                    continue
                key=hashlib.sha256(p.read_bytes()).hexdigest()
                with psycopg.connect('host=postgres dbname=finance user=finance',autocommit=True) as db:
                    if db.execute('SELECT 1 FROM fila WHERE id=%s',(key,)).fetchone():
                        continue
                    origem,texto=extract(p)
                    db.execute('INSERT INTO fila(id,origem,texto) VALUES (%s,%s,%s) ON CONFLICT DO NOTHING',(key,origem,texto[:4000]))
            except Exception as exc:
                print('Falha na leitura',type(exc).__name__)
        time.sleep(60)
if __name__=='__main__':
    main()
