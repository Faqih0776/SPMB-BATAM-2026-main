import { NextResponse } from 'next/server';

function cleanHtml(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchField(html: string, label: string) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<td[^>]*>\\s*${escaped}\\s*<\\/td>[\\s\\S]*?<td[^>]*>\\s*:\\s*<\\/td>[\\s\\S]*?<td[^>]*>([\\s\\S]*?)<\\/td>`, "i"),
    new RegExp(`${escaped}\\s*<\\/[^>]+>[\\s\\S]*?:[\\s\\S]*?<\\/[^>]+>[\\s\\S]*?<[^>]+>([\\s\\S]*?)<\\/[^>]+>`, "i"),
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      return cleanHtml(match[1]);
    }
  }

  return "";
}

function parseReferencePage(html: string, npsn: string) {
  const nama = matchField(html, "Nama");
  if (!nama) return null;

  const lintangMatch = html.match(/Lintang:\s*([0-9.+-]+)/i);
  const bujurMatch = html.match(/Bujur:\s*([0-9.+-]+)/i);

  return {
    npsn,
    nama,
    nama_sekolah: nama,
    alamat_jalan: matchField(html, "Alamat"),
    desa_kelurahan: matchField(html, "Desa/Kelurahan"),
    kecamatan: matchField(html, "Kecamatan/Kota (LN)"),
    kabupaten_kota: matchField(html, "Kab.-Kota/Negara (LN)"),
    propinsi: matchField(html, "Propinsi/Luar Negeri (LN)"),
    status_sekolah: matchField(html, "Status Sekolah"),
    bentuk_pendidikan: matchField(html, "Bentuk Pendidikan"),
    nomor_fax: matchField(html, "Fax"),
    nomor_telepon: matchField(html, "Telepon"),
    email: matchField(html, "Email"),
    website: matchField(html, "Website"),
    lintang: lintangMatch?.[1] || "",
    bujur: bujurMatch?.[1] || "",
    foto_sekolah: [],
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const npsn = searchParams.get('npsn');

  if (!npsn) {
    return NextResponse.json({ message: 'NPSN is required' }, { status: 400 });
  }

  try {
    // 1. Search school by NPSN
    const searchRes = await fetch('https://sekolah.data.kemendikdasmen.go.id/v1/sekolah-service/sekolah/cari-sekolah', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        page: 0,
        size: 1,
        keyword: npsn,
        kabupaten_kota: '',
        bentuk_pendidikan: '',
        status_sekolah: '',
      }),
    });

    const searchData = await searchRes.json();
    let finalData: any = {};

    if (searchData && Array.isArray(searchData.data) && searchData.data.length > 0) {
      const sekolahId = searchData.data[0].sekolah_id;

      // 2. Get full detail using sekolahId
      const detailRes = await fetch(`https://sekolah.data.kemendikdasmen.go.id/v1/sekolah-service/sekolah/full-detail/${sekolahId}`, {
        headers: {
          'User-Agent': 'Mozilla/5.0'
        }
      });
      const detailPayload = await detailRes.json();

      if (detailPayload?.data) {
        if (detailPayload.data.sekolah && detailPayload.data.sekolah.length > 0) {
          finalData = { ...detailPayload.data.sekolah[0] };
        }
        if (detailPayload.data.foto_sekolah) {
          finalData.foto_sekolah = detailPayload.data.foto_sekolah;
        }
      }
    }

    // Fallback: API resmi saat ini kadang mengembalikan payload terenkripsi.
    // Ambil dari halaman referensi resmi berbasis NPSN agar fitur tetap berjalan.
    if (!finalData || Object.keys(finalData).length === 0) {
      const referenceRes = await fetch(
        `https://referensi.data.kemendikdasmen.go.id/pendidikan/npsn/${npsn}`,
        {
          headers: {
            'User-Agent': 'Mozilla/5.0',
          },
        },
      );

      const referenceHtml = await referenceRes.text();
      const parsed = parseReferencePage(referenceHtml, npsn);
      if (!parsed) {
        return NextResponse.json({ message: 'Sekolah tidak ditemukan' }, { status: 404 });
      }
      finalData = parsed;
    }

    return NextResponse.json({
      data: finalData
    });
  } catch (error: any) {
    return NextResponse.json({ message: 'Error fetching Kemdikbud data', error: error.message }, { status: 500 });
  }
}
