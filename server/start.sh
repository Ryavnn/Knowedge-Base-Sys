#!/bin/sh
set -e

echo "Running database migrations..."
python -m flask db upgrade

echo "Starting gunicorn..."
exec gunicorn --bind 0.0.0.0:${PORT:-10000} --workers 1 --threads 2 run:app
