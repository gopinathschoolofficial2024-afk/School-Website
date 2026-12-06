import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  GraduationCap,
  Mail,
  Phone,
  Search,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getAdmissionConfig, type AdmissionConfig } from '../services/api';

export function OnlineAdmissionInfoPage() {
  const { lang, navigate } = useApp();
  const [config, setConfig] = useState<AdmissionConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    getAdmissionConfig()
      .then((res) => {
        if (active) setConfig(res);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load admission details.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center space-y-4">
        <div
          className="w-10 h-10 border-4 border-[#0B1F4A] border-t-[#C9A227] rounded-full animate-spin mx-auto"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-slate-600">
          {lang === 'as' ? 'নামভৰ্তিৰ তথ্য লোড হৈ আছে...' : 'Loading admission information...'}
        </p>
      </div>
    );
  }

  if (error || !config) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div
          className="rounded-2xl bg-white border border-red-200 p-8 text-center space-y-3"
          role="alert"
        >
          <AlertCircle className="w-9 h-9 text-red-600 mx-auto" />
          <h1 className="font-display text-2xl font-bold text-[#0B1F4A]">
            {lang === 'as' ? 'তথ্য উপলব্ধ নহয়' : 'Unable to Load Admission Information'}
          </h1>
          <p className="text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  const isOpen =
    config.status === 'Open' && config.classes.some((c) => c.status === 'Open');

  return (
    <div className="bg-[#F4F7FB] min-h-screen text-[15px]">
      {/* Hero Banner */}
      <section className="bg-[#0B1F4A] text-white border-b-2 border-[#C9A227]/50 relative overflow-hidden">
        <div className="absolute inset-0 bg-school-lattice opacity-65 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-bold uppercase tracking-wider text-[#E2BB4B]">
                {lang === 'as'
                  ? `শিক্ষাবৰ্ষ ${config.session}`
                  : `Academic Session ${config.session}`}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider border ${
                  isOpen
                    ? 'bg-emerald-500/20 text-emerald-100 border-emerald-300/60'
                    : 'bg-red-500/20 text-red-100 border-red-300/60'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isOpen ? 'bg-emerald-300' : 'bg-red-300'
                  }`}
                  aria-hidden="true"
                />
                {isOpen
                  ? lang === 'as'
                    ? 'নামভৰ্তি মুকলি'
                    : 'Admissions Open'
                  : lang === 'as'
                    ? 'নামভৰ্তি বন্ধ'
                    : 'Admissions Closed'}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold text-white tracking-tight">
              {lang === 'as'
                ? `অনলাইন নামভৰ্তি ${config.session}`
                : `Online Admission ${config.session}`}
            </h1>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              {lang === 'as' ? config.schoolNameAs : `${config.schoolNameEn}${config.schoolPlaceSuffix}`}
              {' — '}
              {lang === 'as' ? config.addressAs : config.addressEn}
            </p>

            {config.lastDate && isOpen && (
              <p className="inline-flex items-center gap-2 text-sm font-medium text-[#F6DF92]">
                <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'as'
                    ? `আবেদনৰ অন্তিম তাৰিখ: ${config.lastDate}`
                    : `Last date to apply: ${config.lastDate}`}
                </span>
              </p>
            )}

            {!isOpen && (
              <div
                className="mt-3 rounded-xl bg-amber-500/15 border border-amber-300/50 px-4 py-3.5 text-sm text-amber-100 max-w-2xl"
                role="status"
              >
                {lang === 'as' ? config.closedMessageAs : config.closedMessageEn}
              </div>
            )}

            {/* Action Buttons: Apply Now (hidden if closed) & Track Application */}
            <div className="pt-3 flex flex-wrap items-center gap-3.5">
              {isOpen && (
                <button
                  type="button"
                  onClick={() => navigate('/admission/apply')}
                  className="btn-pro btn-pro-gold px-7 py-3.5 text-base font-bold shadow-lg focus:outline-none focus:ring-2 focus:ring-[#E2BB4B] focus:ring-offset-2 focus:ring-offset-[#0B1F4A]"
                >
                  <GraduationCap className="w-5 h-5" aria-hidden="true" />
                  <span>{lang === 'as' ? 'এতিয়াই আবেদন কৰক' : 'Apply Now'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/admission/track')}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border-2 border-white/75 text-white hover:bg-white/10 hover:border-[#E2BB4B] text-sm sm:text-base font-semibold transition-all focus:outline-none focus:ring-2 focus:ring-[#E2BB4B] focus:ring-offset-2 focus:ring-offset-[#0B1F4A]"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'as' ? 'আবেদন ট্ৰেক কৰক' : 'Track Application'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
        {/* Instructions */}
        <section
          aria-labelledby="admission-instructions-heading"
          className="card-gradient-static card-theme-gold bg-white p-6 sm:p-8 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B1F4A] text-[#E2BB4B] flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2
              id="admission-instructions-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[#0B1F4A]"
            >
              {lang === 'as' ? 'গুৰুত্বপূৰ্ণ নিৰ্দেশনাৱলী' : 'Important Instructions'}
            </h2>
          </div>

          <ol className="space-y-3 list-decimal list-inside text-sm sm:text-[15px] text-slate-700 leading-relaxed">
            {config.instructions.map((item, idx) => (
              <li key={idx} className="pl-1">
                {lang === 'as' ? item.as : item.en}
              </li>
            ))}
          </ol>
        </section>

        {/* Class-wise Seats Table */}
        <section
          aria-labelledby="class-seats-heading"
          className="card-gradient-static card-theme-navy bg-white overflow-hidden"
        >
          <div className="bg-gradient-to-r from-[#0B1F4A] to-[#163473] px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-3">
              <GraduationCap className="w-5 h-5 text-[#E2BB4B]" aria-hidden="true" />
              <h2
                id="class-seats-heading"
                className="font-display text-lg sm:text-xl font-bold text-white"
              >
                {lang === 'as'
                  ? 'শ্ৰেণী অনুসৰি আসনৰ তালিকা'
                  : 'Class-wise Seats & Admission Status'}
              </h2>
            </div>
            <span className="text-xs font-semibold text-slate-200">
              {lang === 'as'
                ? `শিক্ষাবৰ্ষ ${config.session}`
                : `Session ${config.session}`}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4F7FB] text-slate-700 border-b border-slate-200">
                <tr>
                  <th scope="col" className="px-5 py-3.5 font-bold">
                    {lang === 'as' ? 'শ্ৰেণী' : 'Class'}
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-bold">
                    {lang === 'as' ? 'পৰ্যায়' : 'Stage'}
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-bold">
                    {lang === 'as' ? 'শাখা' : 'Streams'}
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-bold text-right">
                    {lang === 'as' ? 'মুঠ আসন' : 'Total Seats'}
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-bold text-right">
                    {lang === 'as' ? 'খালী আসন' : 'Available'}
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-bold text-center">
                    {lang === 'as' ? 'অৱস্থা' : 'Status'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {config.classes.map((cls) => {
                  const rowOpen = config.status === 'Open' && cls.status === 'Open';
                  return (
                    <tr
                      key={cls.id}
                      className={rowOpen ? 'bg-white hover:bg-[#F8FAFE]' : 'bg-slate-50/80'}
                    >
                      <td className="px-5 py-3.5 font-semibold text-[#0B1F4A] whitespace-nowrap">
                        {lang === 'as' ? cls.nameAs : cls.nameEn}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                        {lang === 'as' ? cls.stageAs : cls.stageEn}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {cls.requiresStream && cls.streams?.length
                          ? cls.streams.join(', ')
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5 font-mono-tabular text-right text-slate-700">
                        {cls.totalSeats !== null ? cls.totalSeats : '—'}
                      </td>
                      <td className="px-5 py-3.5 font-mono-tabular text-right font-semibold text-[#0B1F4A]">
                        {cls.availableSeats !== null ? cls.availableSeats : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wide border ${
                            rowOpen
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : 'bg-slate-200 text-slate-600 border-slate-300'
                          }`}
                        >
                          {rowOpen
                            ? lang === 'as'
                              ? 'মুকলি'
                              : 'Open'
                            : lang === 'as'
                              ? 'বন্ধ'
                              : 'Closed'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Required Documents Checklist & Helpline */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <section
            aria-labelledby="req-docs-heading"
            className="lg:col-span-7 card-gradient-static card-theme-teal bg-white p-6 sm:p-8 space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="req-docs-heading"
                  className="font-display text-xl font-bold text-[#0B1F4A]"
                >
                  {lang === 'as'
                    ? 'প্ৰয়োজনীয় নথিপত্ৰৰ তালিকা'
                    : 'Required Documents Checklist'}
                </h2>
                <p className="text-sm text-slate-600">
                  {lang === 'as'
                    ? `ফটো: ≤ ${Math.round(config.fileLimits.photoMaxBytes / 1024)} KB · ছবি: ≤ ${Math.round(config.fileLimits.imageMaxBytes / 1024)} KB · PDF: ≤ ${Math.round(config.fileLimits.pdfMaxBytes / 1024)} KB`
                    : `Photo: max ${Math.round(config.fileLimits.photoMaxBytes / 1024)} KB · Images: max ${Math.round(config.fileLimits.imageMaxBytes / 1024)} KB · PDF: max ${Math.round(config.fileLimits.pdfMaxBytes / 1024)} KB`}
                </p>
              </div>
            </div>

            <ul className="divide-y divide-slate-100">
              <li className="py-3 flex items-start justify-between gap-3">
                <span className="flex items-start gap-2.5 text-sm sm:text-[15px] text-slate-800">
                  <CheckCircle2
                    className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    {lang === 'as'
                      ? 'শেহতীয়া পাছপ’ৰ্ট আকাৰৰ ফটো'
                      : 'Recent Passport-size Photograph of Student'}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-bold px-2.5 py-0.5 rounded bg-[#0B1F4A]/10 text-[#0B1F4A]">
                  {lang === 'as' ? 'বাধ্যতামূলক' : 'Required'}
                </span>
              </li>

              {config.requiredDocuments.map((doc) => (
                <li key={doc.id} className="py-3 flex items-start justify-between gap-3">
                  <span className="flex items-start gap-2.5 text-sm sm:text-[15px] text-slate-800">
                    <CheckCircle2
                      className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      <span className="block">
                        {lang === 'as' ? doc.labelAs : doc.labelEn}
                      </span>
                      {(doc.hintEn || doc.hintAs) && (
                        <span className="block text-xs text-slate-500 mt-0.5">
                          {lang === 'as' ? doc.hintAs || doc.hintEn : doc.hintEn}
                        </span>
                      )}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-xs font-bold px-2.5 py-0.5 rounded ${
                      doc.required
                        ? 'bg-[#0B1F4A]/10 text-[#0B1F4A]'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {doc.required
                      ? lang === 'as'
                        ? 'বাধ্যতামূলক'
                        : 'Required'
                      : lang === 'as'
                        ? 'ঐচ্ছিক / প্ৰযোজ্য হ’লে'
                        : 'Optional'}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* Helpline Card */}
          <section
            aria-labelledby="helpline-heading"
            className="lg:col-span-5 card-gradient-static card-theme-gold bg-white p-6 sm:p-8 space-y-4"
          >
            <h2
              id="helpline-heading"
              className="font-display text-xl font-bold text-[#0B1F4A]"
            >
              {lang === 'as' ? 'নামভৰ্তি সহায় কেন্দ্ৰ' : 'Admission Helpline'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'as'
                ? 'অনলাইন আবেদনত কোনো অসুবিধা হ’লে বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।'
                : 'For any assistance regarding online admission, documents, or seat availability, reach out to the school office.'}
            </p>

            <div className="space-y-3 pt-1 text-sm">
              {config.helpline.phones.map((phone) => (
                <div key={phone} className="flex items-center gap-3 text-slate-800">
                  <Phone className="w-4 h-4 text-[#9A7A16] shrink-0" aria-hidden="true" />
                  <a
                    href={`tel:${phone.replace(/[^+\d]/g, '')}`}
                    className="font-mono-tabular font-semibold text-[#0B1F4A] hover:underline"
                  >
                    {phone}
                  </a>
                </div>
              ))}
              {config.helpline.email && (
                <div className="flex items-center gap-3 text-slate-800">
                  <Mail className="w-4 h-4 text-[#9A7A16] shrink-0" aria-hidden="true" />
                  <a
                    href={`mailto:${config.helpline.email}`}
                    className="font-medium text-[#0B1F4A] hover:underline break-all"
                  >
                    {config.helpline.email}
                  </a>
                </div>
              )}
              <div className="flex items-start gap-3 text-slate-600">
                <Clock className="w-4 h-4 text-[#9A7A16] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'as'
                    ? config.helpline.timingsAs
                    : config.helpline.timingsEn}
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
