FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr tesseract-ocr-por poppler-utils libgomp1 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir "psycopg[binary]>=3.2,<4" faster-whisper==1.1.1
COPY worker.py /worker.py
CMD ["python","-u","/worker.py"]
