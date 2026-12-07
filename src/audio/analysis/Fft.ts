/**
 * In-place radix-2 FFT for one fixed size. The twiddle factors are computed
 * once, so one instance can transform every frame of a song cheaply.
 */
export class Fft {
  private cosTable: Float64Array;
  private sinTable: Float64Array;

  /**
   * Prepares the twiddle factor tables for one transform size.
   *
   * @param size - Number of samples per transform; must be a power of two of at least 2.
   */
  constructor(readonly size: number) {
    if (!Number.isInteger(size) || size < 2 || (size & (size - 1)) !== 0) {
      throw new Error(`FFT size must be a power of two, got ${size}`);
    }

    const halfSize = size / 2;
    this.cosTable = new Float64Array(halfSize);
    this.sinTable = new Float64Array(halfSize);
    for (let k = 0; k < halfSize; k++) {
      const angle = (-2 * Math.PI * k) / size;
      this.cosTable[k] = Math.cos(angle);
      this.sinTable[k] = Math.sin(angle);
    }
  }

  /**
   * Replaces the signal in `real` and `imag` with its spectrum.
   *
   * @param real - Real parts; overwritten with the real parts of the spectrum.
   * @param imag - Imaginary parts (zeros for audio); overwritten likewise.
   */
  transform(real: Float32Array, imag: Float32Array): void {
    const n = this.size;
    if (real.length !== n || imag.length !== n) {
      throw new Error(`FFT expects arrays of length ${n}`);
    }

    // Reorder into bit-reversed index order so the butterflies can work in place.
    let j = 0;
    for (let i = 1; i < n; i++) {
      let bit = n >> 1;
      while ((j & bit) !== 0) {
        j ^= bit;
        bit >>= 1;
      }
      j ^= bit;
      if (i < j) {
        const swapReal = real[i] ?? 0;
        real[i] = real[j] ?? 0;
        real[j] = swapReal;
        const swapImag = imag[i] ?? 0;
        imag[i] = imag[j] ?? 0;
        imag[j] = swapImag;
      }
    }

    for (let blockSize = 2; blockSize <= n; blockSize <<= 1) {
      const halfBlock = blockSize >> 1;
      const tableStep = n / blockSize;
      for (let blockStart = 0; blockStart < n; blockStart += blockSize) {
        for (let k = 0; k < halfBlock; k++) {
          const cos = this.cosTable[k * tableStep] ?? 0;
          const sin = this.sinTable[k * tableStep] ?? 0;
          const even = blockStart + k;
          const odd = even + halfBlock;
          const oddReal = real[odd] ?? 0;
          const oddImag = imag[odd] ?? 0;
          const twiddledReal = oddReal * cos - oddImag * sin;
          const twiddledImag = oddReal * sin + oddImag * cos;
          const evenReal = real[even] ?? 0;
          const evenImag = imag[even] ?? 0;
          real[odd] = evenReal - twiddledReal;
          imag[odd] = evenImag - twiddledImag;
          real[even] = evenReal + twiddledReal;
          imag[even] = evenImag + twiddledImag;
        }
      }
    }
  }
}
