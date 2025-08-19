// Type declarations for html-pdf-node
declare module 'html-pdf-node' {
  interface Options {
    format?: string
    printBackground?: boolean
    margin?: {
      top?: string
      bottom?: string
      left?: string
      right?: string
    }
    timeout?: number
  }

  interface File {
    content: string
  }

  function generatePdf(file: File, options?: Options): Promise<Buffer>
  
  export { generatePdf, Options, File }
  export default { generatePdf }
}
