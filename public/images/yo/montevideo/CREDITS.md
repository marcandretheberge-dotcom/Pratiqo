# Montevideo arrival

Original files (displayed with responsive cropping, not recoloured):

- `rambla.jpg`: Adriano Pesce, *Rambla de montevideo*, Pocitos, 2008. [Public domain](https://commons.wikimedia.org/wiki/File:Rambla_de_montevideo.jpg).
- `asado.jpg`: Gonzalo Velasco, *Asado uruguayo*, Mercado del Puerto, 2008. [Original](https://commons.wikimedia.org/wiki/File:Asado_uruguayo.JPG), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- `candombe.jpg`: Larrycox54, *Candombe Uruguay*, Montevideo, 2011. [Original and CC0 dedication](https://commons.wikimedia.org/wiki/File:Candombe_Uruguay.jpg). A city photograph, not a claim that this picture was taken in Barrio Sur.
- `map.svg`: simplified outlines from [Natural Earth, 1:110m](https://www.naturalearthdata.com/about/terms-of-use/), public domain. Dot at Montevideo (approximately 34.9 S, 56.2 W).

- `recepcion.jpg`: original AI-generated teaching scene (built-in image generation). Brief: a small Montevideo-style hotel reception in afternoon light, with a brass key on a wooden counter, a travel bag on a bench and a closed door. Not a photograph of an identified hotel. The approved Yoppo and departure clip are unchanged.

## Cultural references

- [Montevideo, Ministry of Tourism](https://uruguaynatural.com/es/places/montevideo/): capital, waterfront, Pocitos, museums and gastronomy.
- [Asado and social customs](https://uruguaynatural.com/es/masqueunpais/costumbres/).
- [Candombe and its communities, UNESCO](https://ich.unesco.org/es/RL/00182).

## Review recordings

Version 1 uses locally rendered Spanish, not a recording of a Uruguayan speaker. All spoken lines are in `lib/yo/spanish/montevideoArrival.ts`. The 33 MP3s are rendered once with Kokoro v1.0 (int8 ONNX, ef_dora, es-419, speed 0.94); no model ships to devices. To reproduce, use Python with kokoro-onnx 0.4.9 and soundfile, then run `tools/course-device/record_montevideo.py MODEL VOICES`. The two five-second ambiences are original synthesized illustrations, not field recordings; see `tools/course-device/montevideo_foley.py`. Regional voice and pronunciation still require human listening review.
