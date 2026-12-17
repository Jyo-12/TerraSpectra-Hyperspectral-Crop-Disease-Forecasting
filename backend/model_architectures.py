from torch import nn
import torch

class Hybrid3DCNN(nn.Module):

    def __init__(self, num_classes=2):

        super().__init__()

        # ---------------------------------
        # 3D Convolution Block 1
        # ---------------------------------

        self.conv3d_block1 = nn.Sequential(

            nn.Conv3d(
                in_channels=1,
                out_channels=8,
                kernel_size=(7, 3, 3),
                padding=(3, 1, 1)
            ),

            nn.BatchNorm3d(8),

            nn.ReLU(),

            nn.MaxPool3d(
                kernel_size=(2, 1, 1)
            )
        )

        # ---------------------------------
        # 3D Convolution Block 2
        # ---------------------------------

        self.conv3d_block2 = nn.Sequential(

            nn.Conv3d(
                in_channels=8,
                out_channels=16,
                kernel_size=(5, 3, 3),
                padding=(2, 1, 1)
            ),

            nn.BatchNorm3d(16),

            nn.ReLU(),

            nn.MaxPool3d(
                kernel_size=(2, 1, 1)
            )
        )

        # ---------------------------------
        # 3D Convolution Block 3
        # ---------------------------------

        self.conv3d_block3 = nn.Sequential(

            nn.Conv3d(
                in_channels=16,
                out_channels=32,
                kernel_size=(3, 3, 3),
                padding=(1, 1, 1)
            ),

            nn.BatchNorm3d(32),

            nn.ReLU(),

            nn.AdaptiveAvgPool3d(
                output_size=(8, 7, 7)
            )
        )

        # ---------------------------------
        # 2D Convolution Block
        # ---------------------------------

        self.conv2d_block = nn.Sequential(

            nn.Conv2d(
                in_channels=32 * 8,
                out_channels=64,
                kernel_size=3,
                padding=1
            ),

            nn.BatchNorm2d(64),

            nn.ReLU(),

            nn.Conv2d(
                in_channels=64,
                out_channels=128,
                kernel_size=3,
                padding=1
            ),

            nn.BatchNorm2d(128),

            nn.ReLU()
        )

        # ---------------------------------
        # Global Average Pooling
        # ---------------------------------

        self.global_pool = nn.AdaptiveAvgPool2d(
            output_size=(1, 1)
        )

        # ---------------------------------
        # Classification Head
        # ---------------------------------

        self.classifier = nn.Sequential(

            nn.Flatten(),

            nn.Linear(128, 64),

            nn.ReLU(),

            nn.Dropout(0.3),

            nn.Linear(64, num_classes)
        )

    def forward(self, x):

        # Spectral-spatial feature extraction

        x = self.conv3d_block1(x)

        x = self.conv3d_block2(x)

        x = self.conv3d_block3(x)

        # Convert 3D features into 2D features

        batch, channels, depth, height, width = x.shape

        x = x.reshape(
            batch,
            channels * depth,
            height,
            width
        )

        # Spatial feature refinement

        x = self.conv2d_block(x)

        # Global pooling

        x = self.global_pool(x)

        # Classification logits

        x = self.classifier(x)

        return x

class SpectralTransformer(nn.Module):

    def __init__(
        self,
        channels=32,
        spectral_tokens=8,
        embed_dim=128,
        num_heads=4,
        num_layers=2,
        dropout=0.1
    ):
        super().__init__()

        self.channels = channels
        self.spectral_tokens = spectral_tokens
        self.embed_dim = embed_dim

        # Spectral token embedding
        self.embedding = nn.Linear(
            channels,
            embed_dim
        )

        # Learnable positional embedding
        self.position_embedding = nn.Parameter(
            torch.zeros(
                1,
                spectral_tokens,
                embed_dim
            )
        )

        nn.init.trunc_normal_(
            self.position_embedding,
            std=0.02
        )

        # Transformer encoder
        encoder_layer = nn.TransformerEncoderLayer(
            d_model=embed_dim,
            nhead=num_heads,
            dim_feedforward=256,
            dropout=dropout,
            activation="gelu",
            batch_first=True,
            norm_first=True
        )

        self.transformer = nn.TransformerEncoder(
            encoder_layer,
            num_layers=num_layers,
            enable_nested_tensor=False
        )

        # Feature normalization
        self.normalization = nn.LayerNorm(
            embed_dim
        )

        # Restore original feature channels
        self.projection = nn.Linear(
            embed_dim,
            channels
        )

    def forward(self, x):

        batch, channels, depth, height, width = x.shape

        if channels != self.channels:
            raise ValueError(
                f"Expected {self.channels} channels, "
                f"received {channels}"
            )

        if depth != self.spectral_tokens:
            raise ValueError(
                f"Expected {self.spectral_tokens} spectral tokens, "
                f"received {depth}"
            )

        # Convert spectral features into tokens
        tokens = x.permute(
            0, 3, 4, 2, 1
        ).reshape(
            batch * height * width,
            depth,
            channels
        )

        # Token embedding
        embedded = self.embedding(tokens)

        # Add spectral positional information
        embedded = (
            embedded + self.position_embedding
        )

        # Multi-head spectral self-attention
        attended = self.transformer(embedded)

        # Normalize features
        attended = self.normalization(attended)

        # Project back to original channels
        attended = self.projection(attended)

        # Residual connection
        attended = attended + tokens

        # Restore original 3D feature dimensions
        output = attended.reshape(
            batch,
            height,
            width,
            depth,
            channels
        ).permute(
            0, 4, 3, 1, 2
        ).contiguous()

        return output



class HybridCNNViT(Hybrid3DCNN):

    def __init__(self, num_classes=2):

        super().__init__(
            num_classes=num_classes
        )

        # Week 3: Spectral Vision Transformer
        self.spectral_transformer = SpectralTransformer(
            channels=32,
            spectral_tokens=8,
            embed_dim=128,
            num_heads=4,
            num_layers=2,
            dropout=0.1
        )

    def forward(self, x):

        # Stage 1: Spectral-spatial feature extraction
        x = self.conv3d_block1(x)

        x = self.conv3d_block2(x)

        x = self.conv3d_block3(x)

        # Stage 2: Spectral self-attention
        x = self.spectral_transformer(x)

        # Stage 3: Convert 3D features into 2D features
        batch, channels, depth, height, width = x.shape

        x = x.reshape(
            batch,
            channels * depth,
            height,
            width
        )

        # Stage 4: Spatial feature refinement
        x = self.conv2d_block(x)

        # Stage 5: Global average pooling
        x = self.global_pool(x)

        # Stage 6: Disease classification
        x = self.classifier(x)

        return x

