declare module 'imagetracerjs' {
  interface ImageDataLike {
    width: number
    height: number
    data: Uint8ClampedArray
  }

  interface ImageTracer {
    imagedataToSVG(imageData: ImageDataLike, options?: Record<string, unknown> | string): string
  }

  const ImageTracer: ImageTracer
  export default ImageTracer
}
