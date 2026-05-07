"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, Eye, Edit, Trash2, FileText } from "lucide-react"
import { Participant } from "@/app/admin/dashboard/super/peserta/columns"

interface SimpleTableProps {
  data: Participant[]
  onViewParticipant: (participant: Participant) => void
  onEditParticipant: (participant: Participant) => void
  onViewDocument: (participant: Participant) => void
  onDeleteParticipant: (participantId: string) => void
}

export function SimpleTable({
  data,
  onViewParticipant,
  onEditParticipant,
  onViewDocument,
  onDeleteParticipant,
}: SimpleTableProps) {
  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set())
  const itemsPerPage = 10

  // Filter data based on search term
  const filteredData = data.filter(
    (item) =>
      (item.full_name?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (item.nik || "").includes(searchTerm) ||
      (item.registration_number?.toLowerCase() || "").includes(searchTerm.toLowerCase()) ||
      (item.school_name?.toLowerCase() || "").includes(searchTerm.toLowerCase())
  )

  // Pagination
  const totalPages = Math.ceil(filteredData.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedData = filteredData.slice(startIndex, startIndex + itemsPerPage)

  // Handle row selection
  const handleSelectAll = () => {
    if (selectedRows.size === paginatedData.length) {
      setSelectedRows(new Set())
    } else {
      setSelectedRows(new Set(paginatedData.map(p => p.id)))
    }
  }

  const handleSelectRow = (id: string) => {
    const newSelected = new Set(selectedRows)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedRows(newSelected)
  }

  const isAllSelected = paginatedData.length > 0 && selectedRows.size === paginatedData.length
  const isIndeterminate = selectedRows.size > 0 && selectedRows.size < paginatedData.length

  const getJenjangBadge = (jenjang: string) => {
    const badges: Record<string, { variant: "default" | "secondary" | "outline" | "destructive"; label: string }> = {
      SD: { variant: "default", label: "SD" },
      SMP: { variant: "secondary", label: "SMP" },
      SMA: { variant: "outline", label: "SMA" },
      SMK: { variant: "destructive", label: "SMK" },
    }
    return badges[jenjang] || { variant: "outline", label: jenjang }
  }

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { variant: "default" | "secondary" | "outline" | "destructive"; label: string }> = {
      PENDING: { variant: "outline", label: "Menunggu" },
      APPROVED: { variant: "default", label: "Diterima" },
      REJECTED: { variant: "destructive", label: "Ditolak" },
      VERIFIED: { variant: "default", label: "Terverifikasi" },
      pending: { variant: "outline", label: "Menunggu" },
      approved: { variant: "default", label: "Diterima" },
      rejected: { variant: "destructive", label: "Ditolak" },
      registered: { variant: "secondary", label: "Terdaftar" },
    }
    return badges[status] || { variant: "outline", label: status }
  }

  const getVerificationBadge = (status: string) => {
    const badges: Record<string, { variant: "default" | "secondary" | "outline" | "destructive"; label: string }> = {
      verified: { variant: "default", label: "Terverifikasi" },
      unverified: { variant: "outline", label: "Belum Verifikasi" },
      rejected: { variant: "destructive", label: "Ditolak" },
    }
    return badges[status] || { variant: "outline", label: status }
  }

  return (
    <div className="space-y-4">

      {/* Search */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Input
            placeholder="Cari nama, NIK, no. pendaftaran, atau sekolah..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-sm"
          />
          <div className="text-sm text-muted-foreground">
            Menampilkan {paginatedData.length} dari {filteredData.length} peserta
          </div>
        </div>
        {selectedRows.size > 0 && (
          <div className="text-sm font-medium">
            {selectedRows.size} baris dipilih
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px]">
                <Checkbox
                  checked={isAllSelected}
                  onCheckedChange={handleSelectAll}
                  aria-label="Select all"
                  className="translate-y-[2px]"
                />
              </TableHead>
              <TableHead className="w-[50px]">No</TableHead>
              <TableHead className="w-[100px]">Nomor Pendaftaran</TableHead>
              <TableHead>Nama Lengkap</TableHead>
              <TableHead>Sekolah</TableHead>
              <TableHead>Jenjang</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Verifikasi</TableHead>
              <TableHead>Tanggal Daftar</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedData.length > 0 ? (
              paginatedData.map((participant, index) => (
                <TableRow key={participant.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedRows.has(participant.id)}
                      onCheckedChange={() => handleSelectRow(participant.id)}
                      aria-label="Select row"
                      className="translate-y-[2px]"
                    />
                  </TableCell>
                  <TableCell className="font-medium">
                    {startIndex + index + 1}
                  </TableCell>
                  <TableCell className="font-mono text-sm">
                    {participant.registration_number || "N/A"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-blue-600 text-white text-xs font-semibold">
                        {participant.full_name?.charAt(0)?.toUpperCase() || "?"}
                      </div>
                      <div>
                        <div className="font-medium">{participant.full_name || "N/A"}</div>
                        <div className="text-xs text-muted-foreground">{participant.nik || "N/A"}</div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{participant.school_name || "N/A"}</div>
                      <div className="text-xs text-muted-foreground">{participant.school_npsn || ""}</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="default">{participant.jenjang}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={getStatusBadge(participant.status).variant}>
                      {getStatusBadge(participant.status).label}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={participant.verification_status === "verified" ? "default" : "outline"}>
                      {participant.verification_status === "verified" ? "Lengkap" : "Belum Lengkap"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(participant.created_at).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                          <span className="sr-only">Buka menu</span>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Aksi</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => onViewParticipant(participant)}>
                          <Eye className="mr-2 h-4 w-4" />
                          Lihat Detail
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => onEditParticipant(participant)}>
                          <Edit className="mr-2 h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => onViewDocument(participant)}>
                          <FileText className="mr-2 h-4 w-4" />
                          Lihat Dokumen
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => onDeleteParticipant(participant.id)}
                          className="text-red-600"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Hapus
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center">
                  Tidak ada data peserta.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            Halaman {currentPage} dari {totalPages}
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(currentPage - 1)}
              disabled={currentPage === 1}
            >
              Sebelumnya
            </Button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <Button
                key={page}
                variant={currentPage === page ? "default" : "outline"}
                size="sm"
                onClick={() => setCurrentPage(page)}
              >
                {page}
              </Button>
            ))}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(currentPage + 1)}
              disabled={currentPage === totalPages}
            >
              Selanjutnya
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}