package routes

import (
	"github.com/gin-gonic/gin"
	"github.com/spmb/backend/internal/handler"
	"github.com/spmb/backend/internal/middleware"
	"github.com/spmb/backend/pkg/auth"
)

// SetupAdminRoutes configures all admin routes
func SetupAdminRoutes(
	r *gin.RouterGroup,
	adminAuthHandler *handler.AdminAuthHandler,
	adminSekolahHandler *handler.AdminSekolahHandler,
	adminDinasHandler *handler.AdminDinasHandler,
	adminSuperHandler *handler.AdminSuperHandler,
	berkasHandler *handler.BerkasHandler,
	prestasiDocHandler *handler.PrestasiDocHandler,
	aiHandler *handler.AiHandler,
	jwtService *auth.JWTManager,
	auditMiddleware gin.HandlerFunc,
) {
	// Admin routes group
	adminGroup := r.Group("/admin")
	{
		// Auth routes (no middleware required for login)
		authGroup := adminGroup.Group("/auth")
		{
			authGroup.POST("/login", adminAuthHandler.AdminLogin)
		}

		// Protected routes (require authentication)
		protectedGroup := adminGroup.Group("")
		protectedGroup.Use(middleware.AdminAuthMiddleware(jwtService))
		protectedGroup.Use(auditMiddleware)
		{
			// Auth routes (protected)
			authProtected := protectedGroup.Group("/auth")
			{
				authProtected.GET("/me", adminAuthHandler.GetAdminProfile)
				authProtected.POST("/logout", adminAuthHandler.AdminLogout)
			}

			// File Viewer Proxy
			protectedGroup.GET("/berkas/view/:id", berkasHandler.GetFile)

			// Dashboard Analytics (Shared)
			protectedGroup.GET("/dashboard/coverage-summary", adminSuperHandler.GetCoverageSummary)

			// Common Admin routes (role: dinas, superadmin) - Shared Management
			commonAdminGroup := protectedGroup.Group("")
			commonAdminGroup.Use(middleware.RoleMiddleware("dinas", "superadmin"))
			{
				// System Stats & Health
				commonAdminGroup.GET("/statistik", adminDinasHandler.GetGlobalStatistics)
				commonAdminGroup.GET("/health", adminSuperHandler.GetHealth)

				// Sekolah Management
				commonAdminGroup.GET("/sekolah", adminSuperHandler.GetAllSekolah)
				commonAdminGroup.GET("/sekolah/:id", adminSuperHandler.GetSekolahDetail)
				commonAdminGroup.POST("/sekolah", adminSuperHandler.CreateSekolah)
				commonAdminGroup.PUT("/sekolah/:id", adminSuperHandler.UpdateSekolah)
				commonAdminGroup.DELETE("/sekolah/:id", adminSuperHandler.DeleteSekolah)
				commonAdminGroup.GET("/sekolah/:id/zones", adminSuperHandler.GetSekolahZonesAdmin)
				commonAdminGroup.PUT("/sekolah/:id/zones", adminSuperHandler.UpdateSekolahZones)
				commonAdminGroup.POST("/sekolah/zones/import", adminSuperHandler.ImportSekolahZones)
				commonAdminGroup.POST("/sekolah/decree-import", adminSuperHandler.ImportSekolahDecree)
				commonAdminGroup.GET("/coverage/kelurahan", adminSuperHandler.GetKelurahanCoverageList)
				commonAdminGroup.GET("/coverage/kelurahan/:id", adminSuperHandler.GetKelurahanCoverageDetail)
				commonAdminGroup.PUT("/coverage/kelurahan/:id", adminSuperHandler.UpdateKelurahanCoverage)
				commonAdminGroup.GET("/sekolah/:id/impact", adminSuperHandler.GetSekolahImpact)
				commonAdminGroup.POST("/sync-quota", adminSuperHandler.SyncQuota)

				// Peserta Management
				commonAdminGroup.GET("/peserta", adminSuperHandler.GetAllPeserta)
				commonAdminGroup.GET("/all-peserta", adminSuperHandler.GetAllPesertaSuper)
				commonAdminGroup.POST("/peserta", adminSuperHandler.CreatePeserta)
				commonAdminGroup.GET("/peserta/:id", adminSuperHandler.GetPesertaDetailSuper)
				commonAdminGroup.PUT("/peserta/:id", adminSuperHandler.UpdatePeserta)
				commonAdminGroup.PUT("/peserta/:id/status-bagian", adminDinasHandler.UpdatePesertaGranularStatus)
				commonAdminGroup.DELETE("/peserta/:id", adminSuperHandler.DeletePeserta)
				commonAdminGroup.POST("/peserta/:id/reset-password", adminSuperHandler.ResetPesertaPassword)
				commonAdminGroup.GET("/peserta/:id/berkas", berkasHandler.GetPesertaBerkasAdmin)
				commonAdminGroup.PUT("/peserta/:id/berkas/:berkas_id", berkasHandler.UpdatePesertaBerkasAdmin)
				commonAdminGroup.DELETE("/peserta/:id/berkas/:berkas_id", berkasHandler.DeletePesertaBerkasAdmin)

				// Master Data Management
				commonAdminGroup.GET("/master-data/:type", adminSuperHandler.GetMasterData)
				commonAdminGroup.POST("/master-data/:type", adminSuperHandler.CreateMasterData)
				commonAdminGroup.PUT("/master-data/:type/:id", adminSuperHandler.UpdateMasterData)
				commonAdminGroup.DELETE("/master-data/:type/:id", adminSuperHandler.DeleteMasterData)

				// Jalur Management
				commonAdminGroup.GET("/jalur", adminSuperHandler.GetAllJalur)
				commonAdminGroup.POST("/jalur", adminSuperHandler.CreateJalur)
				commonAdminGroup.PUT("/jalur/:id", adminSuperHandler.UpdateJalur)
				commonAdminGroup.DELETE("/jalur/:id", adminSuperHandler.DeleteJalur)
				commonAdminGroup.PATCH("/jalur/:id/toggle", adminSuperHandler.ToggleJalur)

				// Master Berkas Management
				commonAdminGroup.GET("/berkas", berkasHandler.GetAllMasterBerkasAdmin)
				commonAdminGroup.POST("/berkas", berkasHandler.CreateMasterBerkas)
				commonAdminGroup.PUT("/berkas/:id", berkasHandler.UpdateMasterBerkas)
				commonAdminGroup.DELETE("/berkas/:id", berkasHandler.DeleteMasterBerkas)

				// Settings
				commonAdminGroup.GET("/settings", adminSuperHandler.GetSystemSettings)
				commonAdminGroup.PUT("/settings", adminSuperHandler.UpdateSystemSettings)
				commonAdminGroup.POST("/settings/logo", adminSuperHandler.UploadLogo)
				commonAdminGroup.POST("/settings/video", adminSuperHandler.UploadGreetingVideo)

				// WhatsApp Session Management
				commonAdminGroup.GET("/whatsapp/sessions", adminSuperHandler.GetAllWhatsAppSessions)
				commonAdminGroup.GET("/whatsapp/config", adminSuperHandler.GetWhatsAppConfig)
				commonAdminGroup.PUT("/whatsapp/config", adminSuperHandler.UpdateWhatsAppConfig)
				commonAdminGroup.POST("/whatsapp/connect", adminSuperHandler.ConnectWhatsApp)
				commonAdminGroup.POST("/whatsapp/disconnect", adminSuperHandler.DisconnectWhatsApp)
				commonAdminGroup.POST("/whatsapp/send", adminSuperHandler.SendWhatsAppTestMessage)

				// OTP Management
				commonAdminGroup.GET("/unverified-otp", adminSuperHandler.GetUnverifiedOTPUsers)
				commonAdminGroup.POST("/bulk-verify-otp", adminSuperHandler.BulkVerifyOTP)
				commonAdminGroup.GET("/account-verifications/pending", adminSuperHandler.GetUnverifiedOTPUsers)
				commonAdminGroup.POST("/account-verifications/bulk-update", adminSuperHandler.BulkUpdateAccountVerification)

				// Analytics & Reports (Shared)
				commonAdminGroup.GET("/reports", adminSuperHandler.GetReports)
				commonAdminGroup.GET("/trend", adminDinasHandler.GetTrendAnalysis)
				commonAdminGroup.GET("/laporan-jalur", adminDinasHandler.GetLaporanPerJalur)
				commonAdminGroup.GET("/comparison", adminDinasHandler.CompareSchools)
				commonAdminGroup.GET("/compare", adminDinasHandler.CompareSchools) // Alias for frontend
				commonAdminGroup.GET("/audit", adminDinasHandler.GetAuditTrail)
				commonAdminGroup.GET("/audit-logs", adminDinasHandler.GetAuditTrail) // Alias for frontend
				commonAdminGroup.GET("/export-reports", adminDinasHandler.ExportLaporan)
				commonAdminGroup.GET("/export-laporan", adminDinasHandler.ExportLaporan) // Alias for frontend

				// CMS Management
				cmsGroup := commonAdminGroup.Group("/cms")
				{
					cmsGroup.GET("/timeline", adminSuperHandler.GetTimelines)
					cmsGroup.POST("/timeline", adminSuperHandler.CreateTimeline)
					cmsGroup.PUT("/timeline/:id", adminSuperHandler.UpdateTimeline)
					cmsGroup.DELETE("/timeline/:id", adminSuperHandler.DeleteTimeline)

					cmsGroup.GET("/requirements", adminSuperHandler.GetRequirements)
					cmsGroup.POST("/requirements", adminSuperHandler.CreateRequirement)
					cmsGroup.PUT("/requirements/:id", adminSuperHandler.UpdateRequirement)
					cmsGroup.DELETE("/requirements/:id", adminSuperHandler.DeleteRequirement)

					cmsGroup.GET("/flow", adminSuperHandler.GetRegistrationFlows)
					cmsGroup.POST("/flow", adminSuperHandler.CreateRegistrationFlow)
					cmsGroup.PUT("/flow/:id", adminSuperHandler.UpdateRegistrationFlow)
					cmsGroup.DELETE("/flow/:id", adminSuperHandler.DeleteRegistrationFlow)

					cmsGroup.GET("/faq", adminSuperHandler.GetFAQs)
					cmsGroup.POST("/faq", adminSuperHandler.CreateFAQ)
					cmsGroup.PUT("/faq/:id", adminSuperHandler.UpdateFAQ)
					cmsGroup.DELETE("/faq/:id", adminSuperHandler.DeleteFAQ)

					cmsGroup.GET("/juknis", adminSuperHandler.GetJuknis)
					cmsGroup.POST("/juknis", adminSuperHandler.CreateJuknis)
					cmsGroup.PUT("/juknis/:id", adminSuperHandler.UpdateJuknis)
					cmsGroup.DELETE("/juknis/:id", adminSuperHandler.DeleteJuknis)

					cmsGroup.GET("/information", adminSuperHandler.GetInformations)
					cmsGroup.POST("/information", adminSuperHandler.CreateInformation)
					cmsGroup.PUT("/information/:id", adminSuperHandler.UpdateInformation)
					cmsGroup.DELETE("/information/:id", adminSuperHandler.DeleteInformation)

					cmsGroup.GET("/video-tutorial", adminSuperHandler.GetVideoTutorials)
					cmsGroup.POST("/video-tutorial", adminSuperHandler.CreateVideoTutorial)
					cmsGroup.PUT("/video-tutorial/:id", adminSuperHandler.UpdateVideoTutorial)
					cmsGroup.DELETE("/video-tutorial/:id", adminSuperHandler.DeleteVideoTutorial)
				}
			}

			// Admin Sekolah routes (role: sekolah, kepala_sekolah, dinas, superadmin)
			sekolahGroup := protectedGroup.Group("/sekolah")
			sekolahGroup.Use(middleware.RoleMiddleware("sekolah", "kepala_sekolah", "dinas", "superadmin"))
			{
				sekolahGroup.GET("/peserta/pending", adminSekolahHandler.GetPendingPeserta)
				sekolahGroup.GET("/peserta/verified", adminSekolahHandler.GetVerifiedPeserta)
				sekolahGroup.GET("/riwayat-verifikasi", adminSekolahHandler.GetVerifiedPeserta) // Alias for frontend
				sekolahGroup.GET("/peserta/ranking", adminSekolahHandler.GetRankingPeserta)
				sekolahGroup.GET("/peserta/:id", adminSekolahHandler.GetPesertaDetail)
				sekolahGroup.PUT("/peserta/:id", adminSekolahHandler.UpdatePeserta)
				sekolahGroup.GET("/peserta/:id/berkas", berkasHandler.GetPesertaBerkasAdmin)
				sekolahGroup.PUT("/peserta/:id/berkas/:berkas_id", berkasHandler.UpdatePesertaBerkasAdmin)
				sekolahGroup.GET("/peserta/:id/logs", adminSekolahHandler.GetPesertaLogs)
				sekolahGroup.PUT("/peserta/:id/verify", adminSekolahHandler.VerifyBerkas)
				sekolahGroup.PUT("/peserta/:id/status-bagian", adminSekolahHandler.UpdatePesertaGranularStatus)
				sekolahGroup.GET("/statistik", adminSekolahHandler.GetSekolahStatistics)
				sekolahGroup.GET("/my", adminSekolahHandler.GetMySekolah)
				sekolahGroup.GET("/coverage", adminSekolahHandler.GetMyCoverage)
				sekolahGroup.PUT("/my", adminSekolahHandler.UpdateMySekolah)
				sekolahGroup.POST("/sync-quota", adminSekolahHandler.SyncQuota)
				// Jalur list — accessible by sekolah, dinas, superadmin
				sekolahGroup.GET("/jalur", adminSekolahHandler.GetJalur)
				// Notifikasi & Setting
				sekolahGroup.GET("/notifikasi", adminSekolahHandler.GetSekolahNotifikasi)
				sekolahGroup.GET("/setting", adminSekolahHandler.GetSekolahSetting)
				sekolahGroup.PUT("/setting", adminSekolahHandler.UpdateSekolahSetting)
				// Audit Logs (scoped per sekolah untuk role sekolah, semua log untuk dinas/super)
				sekolahGroup.GET("/audit", adminSekolahHandler.GetAuditLogs)
				sekolahGroup.GET("/audit-logs", adminSekolahHandler.GetAuditLogs)
				sekolahGroup.GET("/export", adminSekolahHandler.GetExport)

				// Verifikasi per jalur
				sekolahGroup.GET("/peserta/by-jalur/:jalurId", adminSekolahHandler.GetPesertaByJalur)

				// Nilai prestasi
				sekolahGroup.GET("/peserta/:id/nilai-prestasi", adminSekolahHandler.GetNilaiPrestasi)
				sekolahGroup.POST("/peserta/:id/nilai-prestasi", adminSekolahHandler.UpsertNilaiPrestasi)

				// Prestasi Document Management
				sekolahGroup.GET("/prestasi-doc/:peserta_id", prestasiDocHandler.GetPesertaPrestasiDocs)
				sekolahGroup.GET("/prestasi-doc-grouped/:peserta_id", prestasiDocHandler.GetPesertaPrestasiDocsGrouped)
				sekolahGroup.PUT("/prestasi-doc/:doc_id", prestasiDocHandler.UpdatePrestasiDoc)
				sekolahGroup.DELETE("/prestasi-doc/:doc_id", prestasiDocHandler.DeletePrestasiDoc)

				// Manajemen Operator — hanya kepala_sekolah
				operatorGroup := sekolahGroup.Group("/operator")
				operatorGroup.Use(middleware.RoleMiddleware("kepala_sekolah"))
				{
					operatorGroup.GET("", adminSekolahHandler.GetOperators)
					operatorGroup.POST("", adminSekolahHandler.CreateOperator)
					operatorGroup.PUT("/:id", adminSekolahHandler.UpdateOperator)
					operatorGroup.POST("/:id/reset-password", adminSekolahHandler.ResetOperatorPassword)
					operatorGroup.DELETE("/:id", adminSekolahHandler.DeleteOperator)
				}

				// Penetapan Kelulusan — hanya kepala_sekolah
				penetapanGroup := sekolahGroup.Group("/penetapan")
				penetapanGroup.Use(middleware.RoleMiddleware("kepala_sekolah"))
				{
					penetapanGroup.POST("/lock/:jalurId", adminSekolahHandler.LockPenetapanJalur)
				}

				// Pengumuman per Jalur & Jenjang — hanya kepala_sekolah
				announceGroup := sekolahGroup.Group("/announcement-config")
				announceGroup.Use(middleware.RoleMiddleware("kepala_sekolah"))
				{
					announceGroup.GET("", adminSekolahHandler.GetAnnouncementConfigs)
					announceGroup.POST("", adminSekolahHandler.UpsertAnnouncementConfig)
					announceGroup.PUT("/:id", adminSekolahHandler.UpsertAnnouncementConfig)
					announceGroup.DELETE("/:id", adminSekolahHandler.DeleteAnnouncementConfig)
				}
			}

			// Admin Dinas routes (role: dinas, superadmin)
			dinasGroup := protectedGroup.Group("/dinas")
			dinasGroup.Use(middleware.RoleMiddleware("dinas", "superadmin"))
			{
				// Core
				dinasGroup.GET("/sekolah", adminDinasHandler.GetAllSekolah)
				dinasGroup.GET("/sekolah/:id/detail", adminDinasHandler.GetSekolahDetail)
				dinasGroup.GET("/sekolah/:id/ranking", adminSekolahHandler.GetRankingPeserta)
				dinasGroup.POST("/sekolah", adminSuperHandler.CreateSekolah)
				dinasGroup.PUT("/sekolah/:id", adminSuperHandler.UpdateSekolah)
				dinasGroup.DELETE("/sekolah/:id", adminSuperHandler.DeleteSekolah)
				dinasGroup.GET("/statistik", adminDinasHandler.GetGlobalStatistics)
				dinasGroup.GET("/peserta", adminDinasHandler.GetAllPeserta)
				dinasGroup.GET("/peserta/:id/detail", adminSuperHandler.GetPesertaDetailSuper)
				dinasGroup.GET("/peserta/:id", adminSuperHandler.GetPesertaDetailSuper)
				// Analytics
				dinasGroup.GET("/laporan-jalur", adminDinasHandler.GetLaporanPerJalur)
				dinasGroup.GET("/trend", adminDinasHandler.GetTrendAnalysis)
				dinasGroup.GET("/audit", adminDinasHandler.GetAuditTrail)
				dinasGroup.GET("/audit-logs", adminDinasHandler.GetAuditTrail) // Alias for frontend
				dinasGroup.GET("/compare", adminDinasHandler.CompareSchools)
				dinasGroup.GET("/comparison", adminDinasHandler.CompareSchools) // Alias for frontend
				dinasGroup.GET("/export-laporan", adminDinasHandler.ExportLaporan)
				dinasGroup.GET("/export-reports", adminDinasHandler.ExportLaporan) // Alias for frontend
				dinasGroup.GET("/jalur", adminSuperHandler.GetAllJalur)
				dinasGroup.GET("/kuota-detail", adminDinasHandler.GetKuotaDetail)
				// Links Management
				dinasGroup.GET("/links", adminDinasHandler.GetLinks)
				dinasGroup.POST("/links", adminDinasHandler.CreateLink)
				dinasGroup.PUT("/links/:id", adminDinasHandler.UpdateLink)
				dinasGroup.DELETE("/links/:id", adminDinasHandler.DeleteLink)
				// Admins Management (Dinas-level)
				dinasGroup.GET("/admins", adminDinasHandler.GetDinasAdmins)
				dinasGroup.POST("/admins", adminDinasHandler.CreateDinasAdmin)
				dinasGroup.PUT("/admins/:id", adminDinasHandler.UpdateDinasAdmin)
				dinasGroup.DELETE("/admins/:id", adminDinasHandler.DeleteDinasAdmin)
				dinasGroup.POST("/admins/:id/reset-password", adminDinasHandler.ResetDinasAdminPassword)
				dinasGroup.POST("/admins/import-excel", adminDinasHandler.ImportDinasAdminsFromExcel)
				// Settings
				dinasGroup.GET("/settings", adminSuperHandler.GetSystemSettings)
				dinasGroup.PUT("/settings", adminSuperHandler.UpdateSystemSettings)

				// Prestasi Document Management (Dinas/SuperAdmin can view across all schools)
				dinasGroup.GET("/prestasi-doc/:peserta_id", prestasiDocHandler.GetPesertaPrestasiDocs)
				dinasGroup.GET("/prestasi-doc-grouped/:peserta_id", prestasiDocHandler.GetPesertaPrestasiDocsGrouped)
				dinasGroup.PUT("/prestasi-doc/:doc_id", prestasiDocHandler.UpdatePrestasiDoc)
				dinasGroup.DELETE("/prestasi-doc/:doc_id", prestasiDocHandler.DeletePrestasiDoc)

			}

			// AI Berkas (Universal for all admins who can view docs)
			aiRoutes := protectedGroup.Group("/ai")
			{
				aiRoutes.GET("/status/:berkas_id", aiHandler.GetAiStatus)
				aiRoutes.POST("/analyze", aiHandler.AnalyzeDocument)
				aiRoutes.GET("/history", aiHandler.GetAllAiVerifications)
				aiRoutes.PUT("/toggle", aiHandler.UpdateAiSettings)
				aiRoutes.POST("/test", aiHandler.TestConnection)
				aiRoutes.POST("/playground", aiHandler.Playground)
				aiRoutes.DELETE("/history/:id", aiHandler.DeleteAiVerification)
				aiRoutes.POST("/history/bulk-delete", aiHandler.BulkDeleteAiVerifications)
				aiRoutes.GET("/models/gemini", aiHandler.GetGeminiModels)
				aiRoutes.GET("/models/openai", aiHandler.GetOpenAIModels)
				aiRoutes.GET("/models/grok", aiHandler.GetGrokModels)
				aiRoutes.GET("/models/anthropic", aiHandler.GetAnthropicModels)
				aiRoutes.GET("/models/ollama", aiHandler.GetOllamaModels)
			}

			// Super Admin routes (role: superadmin only)
			superGroup := protectedGroup.Group("/super")
			superGroup.Use(middleware.RoleMiddleware("superadmin"))
			{
				// Admin management
				superGroup.GET("/admins", adminSuperHandler.GetAllAdmins)
				superGroup.GET("/admins/:id", adminSuperHandler.GetAdminByID)
				superGroup.POST("/admins", adminSuperHandler.CreateAdmin)
				superGroup.PUT("/admins/:id", adminSuperHandler.UpdateAdmin)
				superGroup.DELETE("/admins/:id", adminSuperHandler.DeleteAdmin)
				superGroup.POST("/admins/:id/reset-password", adminSuperHandler.ResetAdminPassword)
				superGroup.POST("/admins/import-excel", adminSuperHandler.ImportAdminsFromExcel)

				// System statistics
				superGroup.GET("/statistik", adminSuperHandler.GetSystemStats)

				// Sekolah management
				superGroup.GET("/sekolah", adminSuperHandler.GetAllSekolah)
				superGroup.GET("/sekolah/:id", adminSuperHandler.GetSekolahDetail)
				superGroup.POST("/sekolah", adminSuperHandler.CreateSekolah)
				superGroup.PUT("/sekolah/:id", adminSuperHandler.UpdateSekolah)
				superGroup.DELETE("/sekolah/:id", adminSuperHandler.DeleteSekolah)
				superGroup.GET("/sekolah/:id/impact", adminSuperHandler.GetSekolahImpact)
				superGroup.GET("/sekolah/:id/ranking", adminSekolahHandler.GetRankingPeserta)
				superGroup.POST("/sync-quota", adminSuperHandler.SyncQuota)

				// Peserta management (super admin view)
				superGroup.GET("/peserta", adminSuperHandler.GetAllPeserta)
				superGroup.POST("/peserta", adminSuperHandler.CreatePeserta)
				superGroup.GET("/peserta/:id", adminSuperHandler.GetPesertaDetailSuper)
				superGroup.PUT("/peserta/:id", adminSuperHandler.UpdatePeserta)
				superGroup.DELETE("/peserta/:id", adminSuperHandler.DeletePeserta)
				superGroup.POST("/peserta/:id/chat", adminSuperHandler.SendParticipantChat)
				superGroup.GET("/peserta/:id/berkas", berkasHandler.GetPesertaBerkasAdmin)
				superGroup.PUT("/peserta/:id/berkas/:berkas_id", berkasHandler.UpdatePesertaBerkasAdmin)
				superGroup.DELETE("/peserta/:id/berkas/:berkas_id", berkasHandler.DeletePesertaBerkasAdmin)

				// Direct endpoint for ps_spmb table
				superGroup.GET("/get-peserta", handler.GetPeserta)
				// All peserta for super admin
				superGroup.GET("/all-peserta", adminSuperHandler.GetAllPesertaSuper)

				// OTP Management
				superGroup.GET("/unverified-otp", adminSuperHandler.GetUnverifiedOTPUsers)
				superGroup.POST("/bulk-verify-otp", adminSuperHandler.BulkVerifyOTP)
				superGroup.GET("/account-verifications/pending", adminSuperHandler.GetUnverifiedOTPUsers)
				superGroup.POST("/account-verifications/bulk-update", adminSuperHandler.BulkUpdateAccountVerification)

				// Jalur management
				superGroup.GET("/jalur", adminSuperHandler.GetAllJalur)
				superGroup.POST("/jalur", adminSuperHandler.CreateJalur)
				superGroup.PUT("/jalur/:id", adminSuperHandler.UpdateJalur)
				superGroup.DELETE("/jalur/:id", adminSuperHandler.DeleteJalur)
				superGroup.PATCH("/jalur/:id/toggle", adminSuperHandler.ToggleJalur)

				// Reports & Analytics
				superGroup.GET("/reports", adminSuperHandler.GetReports)
				superGroup.GET("/aduan", adminSuperHandler.GetComplaints)
				superGroup.PUT("/aduan/:id", adminSuperHandler.UpdateComplaint)
				superGroup.DELETE("/aduan/:id", adminSuperHandler.DeleteComplaint)

				// Bulk Actions
				superGroup.GET("/stats", adminSuperHandler.GetBulkActionStats)
				superGroup.POST("/bulk-action", adminSuperHandler.ExecuteBulkAction)
				superGroup.POST("/bulk-preview", adminSuperHandler.GetBulkActionPreview)

				// Master Data Management
				superGroup.GET("/master-data/:type", adminSuperHandler.GetMasterData)
				superGroup.POST("/master-data/:type", adminSuperHandler.CreateMasterData)
				superGroup.PUT("/master-data/:type/:id", adminSuperHandler.UpdateMasterData)
				superGroup.DELETE("/master-data/:type/:id", adminSuperHandler.DeleteMasterData)

				// Settings
				superGroup.GET("/settings", adminSuperHandler.GetSystemSettings)
				superGroup.PUT("/settings", adminSuperHandler.UpdateSystemSettings)
				superGroup.POST("/settings/logo", adminSuperHandler.UploadLogo)
				superGroup.POST("/settings/video", adminSuperHandler.UploadGreetingVideo)

				// CMS Management
				cmsGroup := superGroup.Group("/cms")
				{
					cmsGroup.GET("/timeline", adminSuperHandler.GetTimelines)
					cmsGroup.POST("/timeline", adminSuperHandler.CreateTimeline)
					cmsGroup.PUT("/timeline/:id", adminSuperHandler.UpdateTimeline)
					cmsGroup.DELETE("/timeline/:id", adminSuperHandler.DeleteTimeline)
					cmsGroup.DELETE("/timeline", adminSuperHandler.DeleteAllTimelines)

					cmsGroup.GET("/requirements", adminSuperHandler.GetRequirements)
					cmsGroup.POST("/requirements", adminSuperHandler.CreateRequirement)
					cmsGroup.PUT("/requirements/:id", adminSuperHandler.UpdateRequirement)
					cmsGroup.DELETE("/requirements/:id", adminSuperHandler.DeleteRequirement)
					cmsGroup.DELETE("/requirements", adminSuperHandler.DeleteAllRequirements)

					cmsGroup.GET("/flow", adminSuperHandler.GetRegistrationFlows)
					cmsGroup.POST("/flow", adminSuperHandler.CreateRegistrationFlow)
					cmsGroup.PUT("/flow/:id", adminSuperHandler.UpdateRegistrationFlow)
					cmsGroup.DELETE("/flow/:id", adminSuperHandler.DeleteRegistrationFlow)
					cmsGroup.DELETE("/flow", adminSuperHandler.DeleteAllFlows)

					cmsGroup.GET("/faq", adminSuperHandler.GetFAQs)
					cmsGroup.POST("/faq", adminSuperHandler.CreateFAQ)
					cmsGroup.PUT("/faq/:id", adminSuperHandler.UpdateFAQ)
					cmsGroup.DELETE("/faq/:id", adminSuperHandler.DeleteFAQ)
					cmsGroup.DELETE("/faq", adminSuperHandler.DeleteAllFAQs)

					cmsGroup.GET("/juknis", adminSuperHandler.GetJuknis)
					cmsGroup.POST("/juknis", adminSuperHandler.CreateJuknis)
					cmsGroup.PUT("/juknis/:id", adminSuperHandler.UpdateJuknis)
					cmsGroup.DELETE("/juknis/:id", adminSuperHandler.DeleteJuknis)
					cmsGroup.DELETE("/juknis", adminSuperHandler.DeleteAllJuknis)

					cmsGroup.GET("/information", adminSuperHandler.GetInformations)
					cmsGroup.POST("/information", adminSuperHandler.CreateInformation)
					cmsGroup.PUT("/information/:id", adminSuperHandler.UpdateInformation)
					cmsGroup.DELETE("/information/:id", adminSuperHandler.DeleteInformation)
					cmsGroup.DELETE("/information", adminSuperHandler.DeleteAllInformations)
					cmsGroup.POST("/:module/upload", adminSuperHandler.UploadCMSMedia)

					cmsGroup.GET("/video-tutorial", adminSuperHandler.GetVideoTutorials)
					cmsGroup.POST("/video-tutorial", adminSuperHandler.CreateVideoTutorial)
					cmsGroup.PUT("/video-tutorial/:id", adminSuperHandler.UpdateVideoTutorial)
					cmsGroup.DELETE("/video-tutorial/:id", adminSuperHandler.DeleteVideoTutorial)
					cmsGroup.DELETE("/video-tutorial", adminSuperHandler.DeleteAllVideoTutorials)
				}

				// Audit Logs
				superGroup.GET("/audit-logs", adminSuperHandler.GetAuditLogs)

				// Backup & Restore
				superGroup.GET("/backups", adminSuperHandler.GetBackups)
				superGroup.POST("/backup", adminSuperHandler.CreateBackup)
				superGroup.POST("/restore", adminSuperHandler.RestoreBackup)
				superGroup.DELETE("/backups/:filename", adminSuperHandler.DeleteBackup)
				superGroup.GET("/backups/:filename/download", adminSuperHandler.DownloadBackup)

				// System Health
				superGroup.GET("/health", adminSuperHandler.GetHealth)

				// WhatsApp Session Management - Multi-Session Support
				superGroup.GET("/whatsapp/sessions", adminSuperHandler.GetAllWhatsAppSessions)
				superGroup.GET("/whatsapp/session/:id", adminSuperHandler.GetWhatsAppSession)
				superGroup.POST("/whatsapp/connect", adminSuperHandler.ConnectWhatsApp)
				superGroup.POST("/whatsapp/disconnect", adminSuperHandler.DisconnectWhatsApp)
				superGroup.DELETE("/whatsapp/session/:id", adminSuperHandler.DeleteWhatsAppSession)
				superGroup.PUT("/whatsapp/session/:id/rename", adminSuperHandler.RenameWhatsAppSession)
				superGroup.PUT("/whatsapp/session/:id/set-default", adminSuperHandler.SetDefaultWhatsAppSession)
				superGroup.PUT("/whatsapp/session/:id/toggle", adminSuperHandler.ToggleWhatsAppSession)
				superGroup.GET("/whatsapp/config", adminSuperHandler.GetWhatsAppConfig)
				superGroup.PUT("/whatsapp/config", adminSuperHandler.UpdateWhatsAppConfig)
				superGroup.POST("/whatsapp/send", adminSuperHandler.SendWhatsAppTestMessage)

				// Export
				superGroup.GET("/export", adminSuperHandler.GetExport)
				superGroup.GET("/export/count", adminSuperHandler.GetExportCount)

				// Berkas Configuration
				superGroup.GET("/berkas", berkasHandler.GetAllMasterBerkasAdmin)
				superGroup.POST("/berkas", berkasHandler.CreateMasterBerkas)
				superGroup.PUT("/berkas/:id", berkasHandler.UpdateMasterBerkas)
				superGroup.DELETE("/berkas/:id", berkasHandler.DeleteMasterBerkas)

				// Announcement config per jalur/jenjang
				superGroup.GET("/announcement-config", adminSuperHandler.GetAnnouncementConfigs)
				superGroup.POST("/announcement-config", adminSuperHandler.UpsertAnnouncementConfig)
				superGroup.PUT("/announcement-config/:id", adminSuperHandler.UpsertAnnouncementConfig)
				superGroup.DELETE("/announcement-config/:id", adminSuperHandler.DeleteAnnouncementConfig)

				// Prestasi Document Management (SuperAdmin can view/manage across all schools)
				superGroup.GET("/prestasi-doc/:peserta_id", prestasiDocHandler.GetPesertaPrestasiDocs)
				superGroup.GET("/prestasi-doc-grouped/:peserta_id", prestasiDocHandler.GetPesertaPrestasiDocsGrouped)
				superGroup.PUT("/prestasi-doc/:doc_id", prestasiDocHandler.UpdatePrestasiDoc)
				superGroup.DELETE("/prestasi-doc/:doc_id", prestasiDocHandler.DeletePrestasiDoc)
			}
		}
	}
}
