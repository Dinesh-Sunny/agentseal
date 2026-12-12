#!/bin/bash
mkdir -p /opt/sealed
curl -s -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/attributes/signer-py > /opt/sealed/signer.py
python3 -c 'import cryptography' || (apt-get update && apt-get install -y python3-cryptography)
mountpoint -q /sys/kernel/config || mount -t configfs none /sys/kernel/config
cat > /etc/systemd/system/sealed-signer.service <<UNIT
[Unit]
After=network-online.target
[Service]
ExecStart=/usr/bin/python3 /opt/sealed/signer.py
Restart=always
RestartSec=2
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable sealed-signer
systemctl restart sealed-signer
