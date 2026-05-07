export interface JalurStat {
  id_jalur: number
  nama_jalur: string
  jenjang: string
  count: number
}

export interface Statistics {
  schools: number
  smpQuotas: number
  sdQuotas: number
  registered: number
  sdRegistered: number
  smpRegistered: number
  jalurStats: JalurStat[]
  lastUpdated: string
}

/**
 * Fetch real-time statistics from the API
 */
export async function getStatistics(): Promise<Statistics> {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080'
    const response = await fetch(`${baseUrl}/api/v1/info/statistics`)

    if (!response.ok) {
      throw new Error('Gagal mengambil statistik dari server')
    }

    const result = await response.json()

    if (result.status && result.data) {
      const data = result.data
      return {
        schools: data.schools || 0,
        smpQuotas: data.smp_quotas ?? data.quotas ?? 0,
        sdQuotas: data.sd_quotas || 0,
        registered: data.registered || 0,
        sdRegistered: data.sd_registered || 0,
        smpRegistered: data.smp_registered || 0,
        jalurStats: data.jalur_stats || [],
        lastUpdated: new Date().toISOString()
      }
    }

    throw new Error('Format data statistik tidak valid')
  } catch (error) {
    console.error('Error fetching statistics:', error)
    // Fallback if API fails
    return {
      schools: 0,
      smpQuotas: 0,
      sdQuotas: 0,
      registered: 0,
      sdRegistered: 0,
      smpRegistered: 0,
      jalurStats: [],
      lastUpdated: new Date().toISOString()
    }
  }
}

/**
 * Format large numbers for display
 */
export function formatNumber(num: number): string {
  return new Intl.NumberFormat('id-ID').format(num)
}
