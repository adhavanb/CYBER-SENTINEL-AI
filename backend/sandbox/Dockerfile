FROM mcr.microsoft.com/playwright/python:v1.49.0-noble

RUN pip install --no-cache-dir playwright==1.49.0
RUN useradd --create-home --shell /bin/bash sandboxuser
WORKDIR /app

COPY worker.py /app/worker.py
RUN chown -R sandboxuser:sandboxuser /app

USER sandboxuser
EXPOSE 8090
CMD ["python", "/app/worker.py"]
