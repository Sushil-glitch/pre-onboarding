import { useEffect, useState } from 'react';
import { Award, Printer, Lock } from 'lucide-react';
import { api } from '../../api/client';
import { Loader } from '../../components/Loader';

export function CertificatePage() {
  const [cert, setCert] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/tech/certificates/me')
      .then((res) => setCert(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader label="Loading certificate..." />;

  if (!cert || cert.revokedAt) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center max-w-lg mx-auto space-y-3">
        <div className="h-11 w-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="text-base font-semibold text-slate-900">
          {cert?.revokedAt ? 'Certificate Revoked' : 'Certificate Locked'}
        </h1>
        <p className="text-xs text-slate-500 leading-relaxed">
          {cert?.revokedAt
            ? `This certificate was revoked: ${cert.revokeReason || 'Contact HR for details.'}`
            : 'Your completion certificate will unlock automatically once all mandatory onboarding requirements are completed and HR/Super Admin grants final approval.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="text-lg font-semibold text-slate-900">Completion Certificate</h1>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-md"
        >
          <Printer className="h-3.5 w-3.5" />
          Download / Print PDF
        </button>
      </div>

      <div className="bg-white border-4 border-slate-900 rounded-lg p-10 text-center space-y-6 shadow-sm">
        <div className="flex items-center justify-center gap-2">
          <div className="h-8 w-8 rounded bg-slate-900 text-white flex items-center justify-center text-xs font-bold">
            OP
          </div>
          <span className="font-bold text-lg text-slate-900">OnboardPro</span>
        </div>

        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-teal-700 font-semibold">Certificate of Completion</p>
          <p className="text-xs text-slate-500">This certifies that</p>
        </div>

        <div className="space-y-1">
          <h2 className="text-3xl font-bold text-slate-900">{cert.user?.fullName}</h2>
          <p className="text-xs font-mono text-slate-500">Employee ID: {cert.user?.employeeCode}</p>
        </div>

        <p className="text-sm text-slate-700 max-w-lg mx-auto leading-relaxed">
          has successfully completed the mandatory pre-onboarding training program in the{' '}
          <strong>{cert.departmentName}</strong> department
          {cert.specialization ? ` (${cert.specialization.replace(/_/g, ' ')})` : ''}.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-8 pt-4 border-t border-slate-200 text-xs text-slate-600">
          <div>
            <p className="font-semibold text-slate-900">{cert.approvedBy?.fullName}</p>
            <p className="text-[11px] text-slate-500">Authorized Approver</p>
          </div>
          <div>
            <p className="font-semibold text-slate-900">{new Date(cert.issuedAt).toLocaleDateString()}</p>
            <p className="text-[11px] text-slate-500">Completion Date</p>
          </div>
          <div>
            <p className="font-mono font-semibold text-teal-700">{cert.certificateCode}</p>
            <p className="text-[11px] text-slate-500">Certificate ID</p>
          </div>
        </div>
        <div className="flex justify-center pt-1 text-teal-600">
          <Award className="h-6 w-6" />
        </div>
      </div>
    </div>
  );
}
