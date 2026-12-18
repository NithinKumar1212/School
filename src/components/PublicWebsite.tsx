import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Laptop,
  Mail,
  MapPin,
  Menu,
  Phone,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AuthUser, GalleryItem, NoticeItem, PublicOverviewData } from '../types';

interface PublicWebsiteProps {
  currentUser: AuthUser | null;
  onOpenPortal: () => void;
}

const HERO_IMAGE = '/assets/aistudio/unnamed_bfb6bd61.jpg';
const HOSTEL_IMAGE = '/src/assets/images/facility_hostel_campus_1797581140781.jpg';
const HOSPITAL_IMAGE = '/src/assets/images/facility_campus_hospital_1797581142200.jpg';
const DIET_IMAGE = '/src/assets/images/facility_diet_training_1797581142242.jpg';
const SCIENCE_LAB_IMAGE = '/src/assets/images/facility_science_lab_1797580481866.jpg';
const LIBRARY_IMAGE = '/src/assets/images/facility_library_hall_1797580482623.jpg';
const COMPUTER_LAB_IMAGE = '/src/assets/images/facility_computer_lab_1797580481921.jpg';

const DEFAULT_ADDRESS =
  'Pedda Muraharipuram (P.M. Puram), Main Road, Pundi, Vajrapukotturu Mandal, Srikakulam District, Andhra Pradesh – 532218';
const DEFAULT_MAPS_URL = 'https://share.google/czbNb9f8U3NOf0zei';

function CampusImage({
  src,
  alt,
  title,
  className = '',
}: {
  src: string;
  alt: string;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0b1f3a] to-[#1c3f6e] p-6 text-center text-white ${className}`}
      >
        <BookOpen className="mb-3 h-8 w-8 text-amber-400" />
        <p className="font-display text-lg font-semibold">{title}</p>
        <p className="mt-1 text-xs text-slate-300">Sai Vineeth Education Institution</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({ currentUser, onOpenPortal }) => {
  const [overview, setOverview] = useState<PublicOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState<'All' | GalleryItem['category']>('All');
  const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);

  // Inquiry Form State
  const [parentName, setParentName] = useState('');
  const [studentName, setStudentName] = useState('');
  const [gradeApplying, setGradeApplying] = useState('Nursery – UKG');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    apiFetch<PublicOverviewData>('/api/public/overview')
      .then((data) => {
        if (!active) return;
        setOverview(data);
        if (data.grades.length > 0) {
          setGradeApplying(data.grades[0]);
        }
      })
      .catch(() => {
        // Silently retain fallback state
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const campusAddress = overview?.institution?.address ?? DEFAULT_ADDRESS;
  const mapsUrl = overview?.institution?.mapsUrl ?? DEFAULT_MAPS_URL;

  const filteredGallery = (overview?.gallery ?? []).filter(
    (item) => galleryFilter === 'All' || item.category === galleryFilter
  );

  async function handleInquirySubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setSubmitting(true);

    try {
      const res = await apiFetch<{ id: number; message: string }>('/api/public/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          parentName,
          studentName,
          gradeApplying,
          email,
          phone,
          message,
        }),
      });
      setFormSuccess(res.message);
      setParentName('');
      setStudentName('');
      setEmail('');
      setPhone('');
      setMessage('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones (Brand wordmark | 5 single-line nav links | 1 primary CTA) */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#0b1f3a] whitespace-nowrap shrink-0 sm:text-xl"
          >
            Sai Vineeth Education Institution
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#programs" className="hover:text-[#0b1f3a] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Programs
            </a>
            <a href="#facilities" className="hover:text-[#0b1f3a] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Facilities
            </a>
            <a href="#gallery" className="hover:text-[#0b1f3a] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Gallery
            </a>
            <a href="#notices" className="hover:text-[#0b1f3a] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Notices
            </a>
            <a href="#admissions" className="hover:text-[#0b1f3a] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0">
              Admissions
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenPortal}
              className="hidden rounded-lg bg-[#0b1f3a] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#132d52] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 whitespace-nowrap shrink-0 sm:inline-flex items-center gap-2"
            >
              {currentUser ? `Open ${currentUser.role === 'admin' ? 'Admin' : 'Teacher'} Portal` : 'Portal Login'}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a href="#programs" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Academic Programs
              </a>
              <a href="#facilities" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Hostel, Hospital & Labs
              </a>
              <a href="#gallery" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Photo Gallery
              </a>
              <a href="#notices" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Notice Board
              </a>
              <a href="#admissions" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Admissions & Address
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenPortal();
                }}
                className="mt-2 w-full rounded-lg bg-[#0b1f3a] px-4 py-2.5 text-center font-semibold text-white"
              >
                {currentUser ? 'Open Academic Portal' : 'Staff & Admin Portal Login'}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section: Architectural 2-Column Split + Proof Strip Below */}
      <section id="top" className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-between lg:col-span-6 lg:py-2">
              <div>
                <p className="text-sm font-medium text-amber-700">
                  Pundi, Vajrapukotturu Mandal · Srikakulam Dist., AP – 532218
                </p>
                <h1
                  className="mt-4 font-display font-bold tracking-tight text-[#0b1f3a]"
                  style={{ fontSize: 'clamp(2.15rem, 3.8vw, 3.4rem)', lineHeight: 1.12, textWrap: 'balance' }}
                >
                  Integrated education from Nursery to Degree & DIET Teacher Training.
                </h1>
                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                  Sai Vineeth Education Institution unites Nursery–10th schooling, Intermediate (MPC, BiPC, CEC, HEC),
                  all Degree streams, and DIET Teachers Training on one residential campus featuring specialist Boys &
                  Girls Hostels and a 24/7 On-Campus Hospital.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#admissions"
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-700 whitespace-nowrap shrink-0"
                >
                  Apply for Admission
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0b1f3a] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <MapPin className="h-4 w-4 text-amber-700" />
                  Campus Location & Photos
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-72 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-96 lg:h-full lg:min-h-[430px]">
                <CampusImage
                  src={HERO_IMAGE}
                  alt="Sai Vineeth Education Institution main campus building in Pundi, Srikakulam"
                  title="Sai Vineeth Education Institution Campus"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 4-Column Institutional Wing Strip */}
          <div className="mt-12 grid grid-cols-1 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
            <div className="p-6">
              <p className="font-mono text-lg font-bold text-[#0b1f3a]">Nursery – 10th</p>
              <p className="mt-1 text-sm text-slate-600">Pre-Primary, Primary & Secondary High School (English Medium)</p>
            </div>
            <div className="p-6">
              <p className="font-mono text-lg font-bold text-[#0b1f3a]">Inter: MPC / BiPC / CEC / HEC</p>
              <p className="mt-1 text-sm text-slate-600">Junior College streams with focused board & entrance coaching</p>
            </div>
            <div className="p-6">
              <p className="font-mono text-lg font-bold text-[#0b1f3a]">Degree (All) & DIET</p>
              <p className="mt-1 text-sm text-slate-600">B.Sc., B.Com., B.A., BBA & D.El.Ed Teachers Training</p>
            </div>
            <div className="p-6">
              <p className="font-mono text-lg font-bold text-[#0b1f3a]">Hostel & Campus Hospital</p>
              <p className="mt-1 text-sm text-slate-600">Residential hostel specialist wing & 24/7 medical care center</p>
            </div>
          </div>
        </div>
      </section>

      {/* Academic Programs & Vision Section */}
      <section id="programs" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-semibold text-amber-700">Academic Wings & Vision</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b1f3a]" style={{ textWrap: 'balance' }}>
              A complete educational pathway from early childhood to higher degrees.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-600">
              Established in 2005 in Pundi, Srikakulam, Sai Vineeth Education Institution is committed to accessible,
              disciplined academics, residential student welfare, and hands-on educator preparation.
            </p>
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold text-[#0b1f3a]">University & Board Recognition</p>
              <p className="mt-1.5 text-sm text-slate-600">
                High School & Junior College follow state board curricula; Sai Vineeth Degree College is affiliated with{' '}
                <strong className="text-slate-900">Dr. B.R. Ambedkar University, Etcherla</strong>.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white lg:col-span-7">
            <div className="p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-[#0b1f3a]">01. School Wing — Nursery to 10th Class</h3>
                <GraduationCap className="h-5 w-5 text-amber-700" />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Activity-based pre-primary learning (Nursery, LKG, UKG), strong foundational literacy and numeracy in
                Grades 1–5, and rigorous SSC Board preparation across Grades 6–10.
              </p>
            </div>
            <div className="p-6">
              <h3 className="text-lg font-semibold text-[#0b1f3a]">02. Junior College (Intermediate) — MPC, BiPC, CEC & HEC</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Dedicated science and humanities tracks in Mathematics–Physics–Chemistry (MPC), Biology–Physics–Chemistry
                (BiPC), Civics–Economics–Commerce (CEC), and History–Economics–Civics (HEC).
              </p>
            </div>
            <div className="p-6">
              <h3 className="text-lg font-semibold text-[#0b1f3a]">03. Degree College — All Undergraduate Streams</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Full-time undergraduate degree programs across B.Sc. (MPCs / BZC), B.Com. (General & Computer
                Applications), B.A., and BBA with practical lab sessions and career readiness mentoring.
              </p>
            </div>
            <div className="p-6">
              <h3 className="text-lg font-semibold text-[#0b1f3a]">04. DIET — Teachers Training Institute (D.El.Ed)</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Comprehensive Diploma in Elementary Education preparing aspiring teachers in child psychology,
                curriculum design, micro-teaching, and supervised classroom internships inside our own School Wing.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Facilities: Hostel Specialist, On-Campus Hospital, DIET & Science Labs */}
      <section id="facilities" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-amber-700">Residential Welfare & Campus Facilities</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b1f3a]">
              Hostel specialist residential care, 24/7 campus hospital, and specialized labs.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Hostel Specialist Card */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 lg:col-span-6">
              <div className="aspect-[16/10] w-full overflow-hidden bg-slate-200">
                <CampusImage
                  src={HOSTEL_IMAGE}
                  alt="Residential Boys and Girls Hostel buildings at Sai Vineeth Education Institution"
                  title="Residential Hostel Specialist Complex"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <BedDouble className="h-4 w-4 text-amber-700" />
                  <span>Separate Boys & Girls Blocks</span>
                  <span aria-hidden="true">·</span>
                  <span>24/7 Wardens & Study Hours</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-semibold text-[#0b1f3a]">
                  Hostel Specialist Residential Wing
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Safe, structured residential hostels for School, Intermediate, Degree, and DIET students featuring
                  supervised evening study hours, purified drinking water, balanced nutritious meals, and dedicated
                  resident wardens.
                </p>
              </div>
            </div>

            {/* On-Campus Hospital Card */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 lg:col-span-6">
              <div className="aspect-[16/10] w-full overflow-hidden bg-slate-200">
                <CampusImage
                  src={HOSPITAL_IMAGE}
                  alt="On-Campus Hospital and Medical Clinic at Sai Vineeth Education Institution"
                  title="24/7 Campus Hospital & Medical Care"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-6">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <HeartPulse className="h-4 w-4 text-amber-700" />
                  <span>24/7 Medical Supervision</span>
                  <span aria-hidden="true">·</span>
                  <span>Observation Beds & First Aid</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-semibold text-[#0b1f3a]">
                  On-Campus Hospital & Student Health Center
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Dedicated in-campus medical clinic and hospital ward staffed by resident nursing personnel and a
                  visiting medical officer for routine health checkups, first aid, and immediate care for hostelers and
                  day scholars.
                </p>
              </div>
            </div>
          </div>

          {/* Academic Labs & Training Row */}
          <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                <CampusImage
                  src={SCIENCE_LAB_IMAGE}
                  alt="Physics, Chemistry and BiPC Laboratory"
                  title="Science & BiPC Labs"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <FlaskConical className="h-3.5 w-3.5 text-amber-700" />
                  <span>MPC · BiPC · B.Sc.</span>
                </div>
                <h3 className="mt-1 font-semibold text-[#0b1f3a]">Science & BiPC Labs</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Practical workstations for Physics, Chemistry, Botany, and Zoology.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                <CampusImage
                  src={COMPUTER_LAB_IMAGE}
                  alt="Computer Science Lab"
                  title="Computer Science Wing"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4">
                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Laptop className="h-3.5 w-3.5 text-amber-700" />
                  <span>B.Sc. · B.Com.(CA) · School</span>
                </div>
                <h3 className="mt-1 font-semibold text-[#0b1f3a]">Computing & IT Lab</h3>
                <p className="mt-1 text-xs text-slate-600">
                  1:1 student workstations for programming, accounting tools, and STEM.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                <CampusImage
                  src={DIET_IMAGE}
                  alt="DIET Teachers Training Classroom"
                  title="DIET Training Hall"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">D.El.Ed Practicum</p>
                <h3 className="mt-1 font-semibold text-[#0b1f3a]">DIET Pedagogy Studio</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Micro-teaching rooms and demonstration classrooms for trainee teachers.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                <CampusImage
                  src={LIBRARY_IMAGE}
                  alt="Central Reference Library"
                  title="Central Library"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4">
                <p className="text-xs text-slate-500">14,000+ Volumes</p>
                <h3 className="mt-1 font-semibold text-[#0b1f3a]">Reference Library</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Subject textbooks, university guides, and silent reading tables.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Photo Gallery Section */}
      <section id="gallery" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-semibold text-amber-700">Campus & Student Life</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b1f3a]">
              Photo Gallery
            </h2>
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b1f3a] hover:text-amber-700"
            >
              View verified campus photos & directions on Google Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            {(['All', 'Campus', 'Academics', 'Events', 'Athletics'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGalleryFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  galleryFilter === cat
                    ? 'bg-[#0b1f3a] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 animate-pulse rounded-xl border border-slate-200 bg-slate-200/70" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGallery.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setLightboxItem(item)}
                className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-colors hover:border-slate-300"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <CampusImage
                    src={item.image_url}
                    alt={item.title}
                    title={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="p-4">
                  <p className="text-xs font-medium text-amber-700">{item.category}</p>
                  <h3 className="mt-1 text-base font-semibold text-[#0b1f3a]">{item.title}</h3>
                  {item.caption && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.caption}</p>}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Announcements & Notice Board */}
      <section id="notices" className="border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-sm font-semibold text-amber-700">Official Circulars</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b1f3a]">
                Announcements & Notice Board
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Examination timetables, admission schedules, and DIET / College circulars published by the institution
                administration.
              </p>
            </div>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 lg:col-span-8">
              {(overview?.notices ?? []).length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No announcements published at this time.
                </div>
              ) : (
                (overview?.notices ?? []).map((notice) => (
                  <div key={notice.id} className="p-6 transition-colors hover:bg-white">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <Calendar className="h-3.5 w-3.5 text-amber-700" />
                      <span className="font-mono tabular-nums">{notice.published_date}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#0b1f3a]">{notice.category}</span>
                      {notice.is_pinned === 1 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-amber-700">Pinned Notice</span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-2 text-lg font-semibold text-[#0b1f3a]">{notice.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{notice.content}</p>
                    <button
                      type="button"
                      onClick={() => setSelectedNotice(notice)}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0b1f3a] hover:text-amber-700"
                    >
                      Read Full Circular
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Contact Us / Admission Inquiry Form */}
      <section id="admissions" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <p className="text-sm font-semibold text-amber-700">Admissions & Campus Location</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b1f3a]">
                Contact Us & Admission Inquiry
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Inquire about day-scholar or residential hostel admission across Nursery–10th, Intermediate
                (MPC/BiPC/CEC/HEC), Degree (All), and DIET Teachers Training.
              </p>

              <div className="mt-8 space-y-4 border-t border-slate-200 pt-6 text-sm text-slate-700">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <div>
                    <p className="font-medium text-slate-900">{campusAddress}</p>
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline"
                    >
                      Open Google Maps Directions & Photos
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 shrink-0 text-amber-700" />
                  <span className="font-mono tabular-nums">+91 8945 244500 / +91 98480 44500</span>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>admissions@saivineeth.edu.in</span>
                </div>
              </div>
            </div>

            <p className="mt-8 text-xs text-slate-500">
              Campus & Hostel Visiting Hours: Monday – Saturday, 8:30 AM to 4:30 PM
            </p>
          </div>

          <form onSubmit={handleInquirySubmit} className="space-y-4 lg:col-span-7">
            {formError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {formError}
              </div>
            )}
            {formSuccess && (
              <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <span>{formSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Parent / Guardian Name *</label>
                <input
                  type="text"
                  required
                  value={parentName}
                  onChange={(e) => setParentName(e.target.value)}
                  placeholder="e.g., Srinivas Rao"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Student / Applicant Name *</label>
                <input
                  type="text"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="e.g., Sai Kiran"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Program / Grade *</label>
                <select
                  value={gradeApplying}
                  onChange={(e) => setGradeApplying(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                >
                  {(overview?.grades ?? [
                    'Nursery – UKG',
                    'Grade 1 – 5',
                    'Grade 6',
                    'Grade 7',
                    'Grade 8',
                    'Grade 9',
                    'Grade 10',
                    'Intermediate MPC',
                    'Intermediate BiPC',
                    'Intermediate CEC',
                    'Intermediate HEC',
                    'B.Sc. (MPCs / BZC)',
                    'B.Com. (Gen / CA)',
                    'B.A. & BBA',
                    'DIET (D.El.Ed)',
                  ]).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email Address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98480 00000"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Message / Hostel Accommodation Preference (Optional)
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Mention if you require Boys/Girls Hostel facility, transport route, or campus tour timing."
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0b1f3a] focus:outline-none"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center rounded-lg bg-[#0b1f3a] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#132d52] disabled:opacity-60"
              >
                {submitting ? 'Submitting Inquiry...' : 'Submit Admission Inquiry'}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-slate-200 bg-[#0b1f3a] py-10 text-slate-300">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-lg font-bold text-white">Sai Vineeth Education Institution</p>
            <p className="mt-1 text-xs text-slate-400">
              Pedda Muraharipuram (P.M. Puram), Main Road, Pundi, Vajrapukotturu, Srikakulam, AP – 532218 · ©{' '}
              {new Date().getFullYear()}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium">
            <a href="#programs" className="hover:text-white">
              Programs
            </a>
            <a href="#facilities" className="hover:text-white">
              Hostel & Hospital
            </a>
            <a href="#notices" className="hover:text-white">
              Notices
            </a>
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white">
              Google Maps
            </a>
            <button type="button" onClick={onOpenPortal} className="text-amber-400 hover:text-amber-300">
              Faculty & Admin Portal
            </button>
          </div>
        </div>
      </footer>

      {/* Gallery Lightbox Modal */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="max-w-3xl overflow-hidden rounded-xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[16/10] w-full bg-slate-100">
              <CampusImage
                src={lightboxItem.image_url}
                alt={lightboxItem.title}
                title={lightboxItem.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="flex items-start justify-between gap-4 p-5">
              <div>
                <p className="text-xs font-semibold text-amber-700">{lightboxItem.category}</p>
                <h3 className="mt-0.5 font-display text-xl font-bold text-[#0b1f3a]">{lightboxItem.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{lightboxItem.caption}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notice Reader Modal */}
      {selectedNotice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="text-xs text-slate-500">
                <span className="font-mono tabular-nums">{selectedNotice.published_date}</span>
                <span className="mx-2" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-amber-700">{selectedNotice.category}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-[#0b1f3a]">{selectedNotice.title}</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">{selectedNotice.content}</p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-semibold text-white"
              >
                Close Circular
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
