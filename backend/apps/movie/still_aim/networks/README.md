# Detection networks

The two networks that find the face or figure in a film's still, in [ncnn](https://github.com/Tencent/ncnn)'s format:
a `.param` file describes a network's layers and the `.bin` beside it holds its weights.

| File | SHA-256 |
| --- | --- |
| `face_detection_yunet_2023mar.param` | `8d4c649e606d816a2ec69851070bbaf6d8abfd1e983e48a779fc84c9fcf1d014` |
| `face_detection_yunet_2023mar.bin` | `60140e3a9491c8fa816d6d4ecc1f9a043a856f6a7c2c8580e33868f99b4342c2` |
| `nanodet_m.param` | `3a7a56919798fb3fb508aaea05cdf5c3426fa69c1394c85de17e4bdc9d7bf971` |
| `nanodet_m.bin` | `04b6e85de8929f0f1603d4ad0c16d065ed8ccec56cbaf23e6d41b0a4d97b1073` |

Run `sha256sum *.param *.bin` here to check them.

## Faces: YuNet

- **Source:** `face_detection_yunet_2023mar.onnx`, from `models/face_detection_yunet` in
  [OpenCV's model zoo](https://github.com/opencv/opencv_zoo), SHA-256
  `8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4`
- **Licence:** MIT, in `LICENSE-yunet`, as that folder publishes it

It is converted once, on a developer's machine, never in the image. To repeat the conversion, with Python 3.13:

1. Install the converter: `pip install pnnx==20261020`
2. Copy the ONNX file to `yunet.onnx` and check its hash against the one above
3. Convert it: `pnnx yunet.onnx inputshape=[1,3,640,640]`. This writes `yunet.ncnn.bin`, which is
   `face_detection_yunet_2023mar.bin`, and `yunet.ncnn.param`, SHA-256
   `b5b3d417feee8493f735eb95b82cca07a6ddf2652c7c6e9171b69506d57b1700`
4. The conversion fixes the network to a 640×640 input. Set the length of its 12 `Reshape` layers to `-1`, any length,
   so that it runs on an image of any size:

    ```bash
    sed -E '/^Reshape /s/ 1=[0-9]+$/ 1=-1/' yunet.ncnn.param > face_detection_yunet_2023mar.param
    ```

5. Compare both files with the hashes above

## People: NanoDet-m

- **Source:** [NanoDet](https://github.com/RangiLyu/nanodet)'s release v0.4.0, `ncnn-nanodet-m.zip`, SHA-256
  `2181ff5091e70b5eb39b5b245f1694c92bca536523c6ee11be81ccda61691392`. Release v0.3.0 carries the same archive as
  `nanodet_m_ncnn_model.zip`. Both files are as the archive holds them
- **Licence:** Apache 2.0, in `LICENSE-nanodet`. The repository's owner published the archive as a release of that
  repository, whose README sets no separate terms for its models, so the files are taken to fall under the
  repository's licence. No licence names the files themselves

The NanoDet-m files that ncnn's own model zoo downloads are a different conversion, kept in a repository with no
licence, and are not used.
