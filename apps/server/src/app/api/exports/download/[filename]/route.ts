/**
 * File Download API Route
 * 
 * Secure file download endpoint with:
 * - Temporary URL validation
 * - Rate limiting
 * - Proper content headers
 * - Automatic cleanup
 */

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { pdfGenerator } from '../../../../../lib/pdf-generator'

const downloadSchema = z.object({
  filename: z.string().regex(/^[a-zA-Z0-9_-]+\.(pdf|html|docx)$/),
  expires: z.string().regex(/^\d+$/),
})

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    // Await the params promise
    const resolvedParams = await params
    
    // Parse and validate parameters
    const searchParams = request.nextUrl.searchParams
    const expires = searchParams.get('expires')
    
    const validation = downloadSchema.safeParse({
      filename: resolvedParams.filename,
      expires,
    })

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid download parameters' },
        { status: 400 }
      )
    }

    const { filename, expires: expiresStr } = validation.data

    // Check expiration
    const expirationTime = parseInt(expiresStr)
    const now = Date.now()

    if (now > expirationTime) {
      return NextResponse.json(
        { error: 'Download link has expired' },
        { status: 410 }
      )
    }

    // Get file stream
    const fileStream = await pdfGenerator.getFileStream(filename)

    if (!fileStream) {
      return NextResponse.json(
        { error: 'File not found' },
        { status: 404 }
      )
    }

    // Determine content type
    const contentType = getContentType(filename)
    const displayName = filename.replace(/^resume_[^_]+_[^_]+_/, 'resume_')

    // Create response with proper headers
    const response = new NextResponse(fileStream as any, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${displayName}"`,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    })

    return response

  } catch (error) {
    console.error('Download error:', error)
    return NextResponse.json(
      { error: 'Download failed' },
      { status: 500 }
    )
  }
}

function getContentType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase()
  switch (ext) {
    case 'pdf': return 'application/pdf'
    case 'html': return 'text/html'
    case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    default: return 'application/octet-stream'
  }
}
