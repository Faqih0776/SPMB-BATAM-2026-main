"use client"

import { useEffect, useState } from "react"
import { Participant } from "../columns"
import { getApiUrl } from "@/lib/api"

export default function DebugPesertaPage() {
  const [participants, setParticipants] = useState<Participant[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem("admin_token") || "mock_token"
        const res = await fetch(getApiUrl("api/v1/admin/super/peserta"), {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })
        const data = await res.json()
        console.log("Raw API response:", data)
        const participants = Array.isArray(data) ? data : (data.data || [])
        setParticipants(participants)
        console.log("Set participants to:", participants)
      } catch (error) {
        console.error("Error:", error)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  if (loading) return <div>Loading...</div>

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Debug Peserta</h1>
      <p>Total: {participants.length}</p>
      <div className="mt-4">
        {participants.map((p, i) => (
          <div key={i} className="border p-2 mb-2">
            <p>Nama: {p.full_name}</p>
            <p>No. Reg: {p.registration_number}</p>
            <p>Sekolah: {p.school_name}</p>
            <p>Jenjang: {p.jenjang}</p>
            <p>Status: {p.status}</p>
            <p>Verifikasi: {p.verification_status}</p>
          </div>
        ))}
      </div>
    </div>
  )
}