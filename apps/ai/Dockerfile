FROM python:3.13-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
COPY pyproject.toml ./
COPY medistore_ai ./medistore_ai
RUN pip install .
USER nobody
EXPOSE 8100
HEALTHCHECK --interval=5s --timeout=3s --retries=10 \
  CMD ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8100/health', timeout=2)"]
CMD ["uvicorn", "medistore_ai.app:create_app", "--factory", "--host", "0.0.0.0", "--port", "8100"]
