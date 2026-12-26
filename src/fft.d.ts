declare module 'fft.js' {
  export default class FFT {
    constructor(size: number)
    createComplexArray(): number[]
    realTransform(output: number[], input: number[]): void
    inverseTransform(output: number[], input: number[]): void
    completeSpectrum(spectrum: number[]): void
  }
}
