import { NextRequest, NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json({
    schools: 142,
    quotas: 8421,
    registered: 30200,
    lastUpdated: new Date().toISOString()
  })
}
