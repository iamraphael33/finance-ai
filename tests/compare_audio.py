"""Execute dentro do extrator com uma pasta de WAV sintéticos e transcrições .txt."""
import sys, time, csv
from pathlib import Path
from faster_whisper import WhisperModel
out=csv.writer(sys.stdout)
out.writerow(['modelo','arquivo','segundos','transcricao_exata'])
for name in ['tiny','base','small']:
    m=WhisperModel(name,device='cpu',compute_type='int8')
    for f in sorted(Path(sys.argv[1]).glob('*.wav')):
        ref=f.with_suffix('.txt').read_text().strip().casefold()
        start=time.perf_counter()
        texto=' '.join(s.text for s in m.transcribe(str(f),language='pt')[0]).strip().casefold()
        out.writerow([name,f.name,round(time.perf_counter()-start,3),ref==texto])
