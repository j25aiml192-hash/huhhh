#!/bin/bash
# Generate self-signed SSL certificates for local development
# Usage: ./generate-certs.sh

set -e

SSL_DIR="$(dirname "$0")/ssl"
mkdir -p "$SSL_DIR"

# Configuration
DAYS=365
KEY_SIZE=2048
COMMON_NAME="arthsetu.local"

echo "Generating self-signed SSL certificate..."

# Generate private key and certificate
openssl req -x509 \
    -nodes \
    -days $DAYS \
    -newkey rsa:$KEY_SIZE \
    -keyout "$SSL_DIR/server.key" \
    -out "$SSL_DIR/server.crt" \
    -subj "/CN=$COMMON_NAME" \
    -addext "subjectAltName=DNS:$COMMON_NAME,DNS:localhost,IP:127.0.0.1"

echo ""
echo "Certificate generated successfully!"
echo "  Key:  $SSL_DIR/server.key"
echo "  Cert: $SSL_DIR/server.crt"
echo ""
echo "Note: Your browser will show a security warning."
echo "Accept the certificate to use ArthSetu over HTTPS."
