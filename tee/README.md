# TEE signer (GCP Confidential VM, AMD SEV-SNP)

`signer.py` runs inside the VM. It makes an Ed25519 key in enclave memory at boot, puts
`sha512("agentseal:v1:" + pubkey)` into the SEV-SNP report's REPORT_DATA, and signs records on `POST /sign`
(bearer token from instance metadata `sealed-token`). The app (`src/lib/tee/remote.ts`) checks AMD's
signature chain (VCEK -> ASK -> ARK), the key binding, and Google's instance identity token before using it.

Create (Cloud Shell, from this folder):

```
gcloud compute instances create sealed-tee --zone=europe-west4-a --machine-type=n2d-standard-2 \
  --min-cpu-platform="AMD Milan" --confidential-compute-type=SEV_SNP --maintenance-policy=TERMINATE \
  --image-family=ubuntu-2404-lts-amd64 --image-project=ubuntu-os-cloud --tags=sealed-tee \
  --metadata=sealed-token=$(openssl rand -hex 24) --metadata-from-file=startup-script=startup.sh,signer-py=signer.py
gcloud compute firewall-rules create sealed-tee-8080 --allow=tcp:8080 --target-tags=sealed-tee
```

Then set `TEE_SIGNER_URL=http://<vm-ip>:8080` and `TEE_SIGNER_TOKEN=<token>` in `.env.local`.
Without them, or if the VM is unreachable, the app falls back to the mock signer and the TEE badge says MOCK.
