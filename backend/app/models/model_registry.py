import hashlib
import json
from pathlib import Path
import torch
from model_architectures import Hybrid3DCNN, HybridCNNViT

class ModelRegistry:
    def __init__(self, base: Path):
        self.base = base
        self.models = {}
        self.config = json.loads((base / 'model_config.json').read_text())

    def load(self):
        loaded = {}
        for name, architecture in {'V1': Hybrid3DCNN, 'V3': HybridCNNViT}.items():
            meta = self.config['models'][name]
            path = self.base / 'checkpoints' / f'{name}.pth'
            if hashlib.sha256(path.read_bytes()).hexdigest() != meta['sha256']:
                raise ValueError(f'{name}: checksum mismatch')
            ck = torch.load(path, map_location='cpu', weights_only=True)
            model = architecture().cpu().eval()
            model.load_state_dict(ck['model_state_dict'], strict=True)
            mean, std = (ck[k].float().cpu() for k in ('normalization_mean','normalization_std'))
            threshold = float(ck['decision_threshold'])
            if (sum(p.numel() for p in model.parameters()) != meta['parameters'] or mean.shape != (204,) or std.shape != (204,) or not torch.isfinite(mean).all() or not torch.isfinite(std).all() or not (std > 0).all() or not 0 <= threshold <= 1 or abs(threshold-meta['threshold']) > 1e-12):
                raise ValueError(f'{name}: invalid model metadata')
            loaded[name] = (model, mean, std, threshold)
        self.models = loaded

    @torch.inference_mode()
    def predict(self, name, patches):
        model, mean, std, threshold = self.models[name]
        x = torch.as_tensor(patches, dtype=torch.float32, device='cpu')
        if x.ndim != 5 or tuple(x.shape[1:]) != (1,204,7,7) or not 1 <= len(x) <= 64 or not torch.isfinite(x).all():
            raise ValueError('Expected finite raw patches (B,1,204,7,7), B=1..64')
        scores = model((x-mean.view(1,1,204,1,1))/std.view(1,1,204,1,1)).softmax(1)[:,1]
        if not torch.isfinite(scores).all():
            raise ValueError('Nonfinite model output')
        return scores, (scores >= threshold).long()
