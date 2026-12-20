"use client";

import { CertificateApprovalSection } from "@/components/page/hr/CertificateApprovalSection";
import { useAppNameSpace } from "@/hooks/useAppNameSpace";
import { useApi } from "@/hooks/useService/useApi";
import { useCallback } from "react";
import { toast } from "sonner";

export default function HrCertificateApprovalContainer() {
  const api = useApi();
  const ns = useAppNameSpace();

  const pendingQuery = api.certificate.query.pendingApprovals();
  const issuedQuery = api.certificate.query.list({
    approvalStatus: "GENERATED",
    limit: 100,
  });
  const approveMutation = api.certificate.mutate.approve();
  const rejectMutation = api.certificate.mutate.reject();
  const regenerateMutation = api.certificate.mutate.regenerate();
  const downloadMutation = api.certificate.mutate.download();

  const handleApprove = useCallback(
    async (id: string) => {
      const confirmed = await ns.alert.confirm({
        title: "Setujui & Terbitkan Sertifikat?",
        deskripsi:
          "Sertifikat resmi dengan pengesahan QR Code dan kode pribadi unik akan diterbitkan. File PDF disimpan di selama 15 hari untuk diunduh peserta.",
        confirmButtonText: "Ya, Terbitkan",
        icon: "question",
      });
      if (!confirmed) return;

      await approveMutation.mutateAsync(id);
      await issuedQuery.refetch();
    },
    [approveMutation, issuedQuery, ns.alert],
  );

  const handleReject = useCallback(
    async (id: string, reason: string) => {
      await rejectMutation.mutateAsync({ id, reason });
    },
    [rejectMutation],
  );

  const handleRegenerate = useCallback(
    async (certificateId: string, certificateNumber?: string) => {
      const confirmed = await ns.alert.confirm({
        title: "Terbitkan Ulang PDF Sertifikat?",
        deskripsi: `File PDF sertifikat (${certificateNumber || certificateId}) akan dibuat ulang di Cloudflare R2 dengan masa simpan baru 15 hari. Kode pribadi & URL QR verifikasi tetap sama.`,
        confirmButtonText: "Terbitkan Ulang PDF",
        icon: "question",
      });
      if (!confirmed) return;

      await regenerateMutation.mutateAsync({ certificateId });
      await issuedQuery.refetch();
    },
    [issuedQuery, ns.alert, regenerateMutation],
  );

  const handleDownload = useCallback(
    async (certificateId: string, certificateNumber?: string) => {
      try {
        toast.loading("Menyiapkan file PDF sertifikat...", {
          id: "hr-cert-download",
        });
        const response = await downloadMutation.mutateAsync({ certificateId });
        let filename = certificateNumber
          ? `Sertifikat-Magang-${certificateNumber.replace(/[/\\:*?"<>|]/g, "-")}.pdf`
          : "Sertifikat-Magang.pdf";
        const disposition = response.headers.get("content-disposition");
        if (disposition?.includes("filename=")) {
          const match = disposition.match(/filename="?([^"]+)"?/);
          if (match?.[1]) {
            filename = match[1];
          }
        }
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", filename);
        document.body.appendChild(link);
        link.click();
        link.parentNode?.removeChild(link);
        window.URL.revokeObjectURL(url);
        toast.success("Sertifikat berhasil diunduh", {
          id: "hr-cert-download",
        });
      } catch (error) {
        const apiStatus = (error as { status?: number } | null)?.status;
        if (apiStatus === 410) {
          await issuedQuery.refetch();
          toast.error(
            'File PDF telah melewati masa simpan 15 hari di R2. Klik "Terbitkan Ulang PDF" jika perlu membuat file baru.',
            { id: "hr-cert-download", duration: 5000 },
          );
          return;
        }
        toast.error(
          error instanceof Error ? error.message : "Gagal mengunduh sertifikat",
          {
            id: "hr-cert-download",
          },
        );
      }
    },
    [downloadMutation, issuedQuery],
  );

  const handleRetry = useCallback(() => {
    void pendingQuery.refetch();
    void issuedQuery.refetch();
  }, [issuedQuery, pendingQuery]);

  return (
    <CertificateApprovalSection
      state={{
        isPending: pendingQuery.isPending,
        isError: pendingQuery.isError,
        errorMessage: pendingQuery.error?.message,
        certificates: pendingQuery.data ?? [],
        isIssuedPending: issuedQuery.isPending,
        isIssuedError: issuedQuery.isError,
        issuedErrorMessage: issuedQuery.error?.message,
        issuedCertificates: issuedQuery.data ?? [],
        isApproving: approveMutation.isPending,
        isRejecting: rejectMutation.isPending,
        isRegenerating: regenerateMutation.isPending,
        isDownloading: downloadMutation.isPending,
      }}
      actions={{
        onApprove: handleApprove,
        onReject: handleReject,
        onRegenerate: handleRegenerate,
        onDownload: handleDownload,
        onRetry: handleRetry,
      }}
    />
  );
}
