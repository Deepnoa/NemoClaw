#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/NVIDIA/NemoClaw.git}"
REPO_DIR="${REPO_DIR:-$HOME/NemoClaw}"

echo "[setup] Updating Ubuntu packages..."
sudo apt update
sudo apt upgrade -y

echo "[setup] Installing base tools..."
sudo apt install -y \
  git \
  curl \
  build-essential \
  ca-certificates \
  gnupg \
  lsb-release

echo "[setup] Installing Node.js LTS..."
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt install -y nodejs

echo "[setup] Installing Docker engine inside WSL..."
sudo apt install -y docker.io
sudo usermod -aG docker "$USER"

echo "[setup] Starting Docker service..."
if command -v systemctl >/dev/null 2>&1; then
  sudo systemctl enable docker || true
  sudo systemctl start docker || true
else
  sudo service docker start || true
fi

echo "[setup] Installing NVIDIA Container Toolkit..."
distribution=$(. /etc/os-release; echo "${ID}${VERSION_ID}")
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey \
  | sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg
curl -fsSL "https://nvidia.github.io/libnvidia-container/${distribution}/libnvidia-container.list" \
  | sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' \
  | sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list >/dev/null
sudo apt update
sudo apt install -y nvidia-container-toolkit

echo "[setup] Configuring Docker runtime for NVIDIA..."
sudo nvidia-ctk runtime configure --runtime=docker
if command -v systemctl >/dev/null 2>&1; then
  sudo systemctl restart docker || true
else
  sudo service docker restart || true
fi

echo "[setup] Verifying Docker..."
docker --version
docker run hello-world

echo "[setup] Verifying GPU in Docker..."
docker run --rm --gpus all nvidia/cuda:12.3.1-base-ubuntu22.04 nvidia-smi

echo "[setup] Cloning NemoClaw..."
if [ ! -d "$REPO_DIR/.git" ]; then
  git clone "$REPO_URL" "$REPO_DIR"
fi
cd "$REPO_DIR"

echo "[setup] Verifying NemoClaw CLI..."
node ./bin/nemoclaw.js help
node ./bin/nemoclaw.js status

cat <<'EOF'

[setup] Next recommended steps:
  1. Install OpenShell inside WSL
  2. Install OpenClaw inside WSL
  3. Re-run:
       node ./bin/nemoclaw.js status
       node ./bin/nemoclaw.js start
       node ./bin/nemoclaw.js stop
  4. Validate sandbox-oriented commands once OpenShell/OpenClaw are present

EOF
