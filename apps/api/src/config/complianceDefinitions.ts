/**
 * Default compliance checklist.
 *
 * IMPORTANT: No item below has been verified against an official, signed
 * government source. Research could only reach secondary sources (see
 * docs/compliance-sources.md). Every item whose legal basis is unverified is
 * therefore seeded as `pending_verification` with the level it is *reported*
 * to have in `proposedLevel`. The pharmacy owner can promote an item once a
 * lawyer or the licensing authority has confirmed the source.
 */
import type { AutoCheck } from '../models/ComplianceItem';

export interface ComplianceDefinition {
  key: string;
  title: string;
  description: string;
  group: string;
  requirementLevel: 'legally_required' | 'conditionally_required' | 'recommended' | 'pending_verification';
  proposedLevel: 'legally_required' | 'conditionally_required' | 'recommended' | null;
  sourceVerification: 'official_source_verified' | 'secondary_source_only' | 'not_verified' | 'not_applicable';
  appliesTo: 'all' | 'retail' | 'hospital' | 'other';
  autoCheck: AutoCheck | null;
  actionPath: string;
  reviewIntervalDays: number;
  legalReference: {
    sourceTitle: string;
    authority: string;
    orderNumber: string;
    publicationDate: string;
    effectiveDate: string;
    applicability: string;
    requirementText: string;
    url: string;
    notes: string;
  };
}

const UP_FSDA = {
  sourceTitle: 'Direction to retail chemists and hospital pharmacies on public self-disclosure (website and QR code)',
  authority: 'Food Safety and Drug Administration, Uttar Pradesh',
  orderNumber: 'Not verified',
  publicationDate: 'Not verified',
  effectiveDate: 'Not verified',
  applicability: 'Reported: retail medical stores and hospital / nursing-home pharmacies in Uttar Pradesh',
  url: '',
  notes:
    'Only reported by secondary sources (mostly compliance-software vendors). The original signed direction, its number and dates have NOT been verified. Obtain the order from fsda.up.gov.in or the local Drug Inspector before relying on it.',
};

const FORM_20_21 = {
  sourceTitle: 'Drugs Rules, 1945 — conditions printed on retail sale licences (Form 20 / Form 21)',
  authority: 'Ministry of Health and Family Welfare, Government of India (under the Drugs and Cosmetics Act, 1940)',
  orderNumber: 'Licence condition (not a separately numbered rule)',
  publicationDate: 'Not verified',
  effectiveDate: 'Not verified',
  applicability: 'Holders of retail sale drug licences',
  url: 'https://cdsco.gov.in',
  notes: 'Wording widely quoted by secondary sources; check against the conditions printed on your own licence and the current Drugs Rules published by CDSCO.',
};

const PPR_2015 = {
  sourceTitle: 'Pharmacy Practice Regulations, 2015',
  authority: 'Pharmacy Council of India',
  orderNumber: 'Gazette of India, Part III, Section 4 (clause number not verified)',
  publicationDate: 'Reported as January 2015 — not verified',
  effectiveDate: 'Not verified',
  applicability: 'Registered pharmacists in all practice settings',
  url: 'https://www.pci.nic.in',
  notes: 'Content consistent across secondary sources; clause numbering not verified against the Gazette.',
};

export const COMPLIANCE_DEFINITIONS: ComplianceDefinition[] = [
  {
    key: 'pharmacy_identity',
    title: 'Pharmacy identity published',
    description: 'Pharmacy name, category and primary phone number are shown on the public website.',
    group: 'Pharmacy identity',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'pharmacy_identity',
    actionPath: '/admin/profile',
    reviewIntervalDays: 0,
    legalReference: { ...UP_FSDA, requirementText: 'Reported: a public website or portal showing the pharmacy name.' },
  },
  {
    key: 'drug_licence',
    title: 'Drug licence details published',
    description: 'At least one drug licence with type and number is verified and published on the website.',
    group: 'Drug licence',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'drug_licence',
    actionPath: '/admin/licence',
    reviewIntervalDays: 0,
    legalReference: { ...UP_FSDA, requirementText: 'Reported: drug licence number (Form 20/21) shown on the public website.' },
  },
  {
    key: 'licence_holder',
    title: 'Licence-holder information',
    description: 'The licence-holder name is recorded on the pharmacy profile and the published licence.',
    group: 'Drug licence',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'licence_holder',
    actionPath: '/admin/licence',
    reviewIntervalDays: 0,
    legalReference: { ...UP_FSDA, requirementText: 'Reported: licence-holder name shown on the public website.' },
  },
  {
    key: 'premises_address',
    title: 'Licensed premises address',
    description: 'A complete premises address (street, city, PIN code) is on the profile and the published licence.',
    group: 'Drug licence',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'premises_address',
    actionPath: '/admin/profile',
    reviewIntervalDays: 0,
    legalReference: { ...UP_FSDA, requirementText: 'Reported: licensed premises address shown on the public website.' },
  },
  {
    key: 'licence_displayed_on_premises',
    title: 'Licence displayed inside the premises',
    description: 'The original licence is displayed in a prominent place in the part of the premises open to the public. Confirm manually.',
    group: 'Drug licence',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: null,
    actionPath: '/admin/compliance',
    reviewIntervalDays: 180,
    legalReference: {
      ...FORM_20_21,
      requirementText: 'As quoted by secondary sources: "The licence shall be displayed in a prominent place in a part of the premises open to the public."',
    },
  },
  {
    key: 'pharmacist_info',
    title: 'Registered pharmacist published',
    description: 'A pharmacist record has recorded consent, is verified against the registration certificate and is published.',
    group: 'Pharmacist',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'pharmacist_info',
    actionPath: '/admin/pharmacist',
    reviewIntervalDays: 0,
    legalReference: {
      ...UP_FSDA,
      requirementText: "Reported: the registered pharmacist's name shown on the public website.",
    },
  },
  {
    key: 'pharmacist_photo',
    title: 'Pharmacist photograph',
    description: 'The published pharmacist record includes a photograph.',
    group: 'Pharmacist',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'pharmacist_photo',
    actionPath: '/admin/pharmacist',
    reviewIntervalDays: 0,
    legalReference: {
      ...UP_FSDA,
      requirementText: "Reported: the registered pharmacist's photograph shown on the public website. PPR 2015 is also reported to require the photograph near the dispensing area.",
    },
  },
  {
    key: 'pharmacist_registration',
    title: 'Pharmacist registration number',
    description: 'The published pharmacist has a registration number, State Pharmacy Council and an active registration status.',
    group: 'Pharmacist',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'pharmacist_registration',
    actionPath: '/admin/pharmacist',
    reviewIntervalDays: 0,
    legalReference: {
      ...UP_FSDA,
      requirementText: 'Reported: the State Pharmacy Council registration number of the pharmacist shown on the public website.',
    },
  },
  {
    key: 'pharmacist_display_at_counter',
    title: 'Pharmacist details displayed at the dispensing area',
    description: "The pharmacist's name, registration number, qualification and photograph are displayed next to the dispensing area. Confirm manually.",
    group: 'Pharmacist',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: null,
    actionPath: '/admin/compliance',
    reviewIntervalDays: 180,
    legalReference: {
      ...PPR_2015,
      requirementText:
        "As summarised by secondary sources: the pharmacist's name, registration number, qualification and photograph are to be displayed next to the dispensing area.",
    },
  },
  {
    key: 'weekly_stock_update',
    title: 'Medicine stock updated within the review interval',
    description: 'The public inventory has been updated within the configured review interval (7 days by default).',
    group: 'Inventory',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'weekly_stock_update',
    actionPath: '/admin/inventory',
    reviewIntervalDays: 7,
    legalReference: { ...UP_FSDA, requirementText: 'Reported: a medicine stock list on the website, updated weekly.' },
  },
  {
    key: 'public_website',
    title: 'Public website address configured',
    description: 'The public website URL is saved in Settings so it can be shared and encoded in the QR code.',
    group: 'Website and QR code',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'public_website',
    actionPath: '/admin/settings',
    reviewIntervalDays: 0,
    legalReference: { ...UP_FSDA, requirementText: 'Reported: a public website or portal for self-disclosure.' },
  },
  {
    key: 'qr_ready',
    title: 'QR code generated for the current website address',
    description: 'A QR code has been generated for the configured public website URL.',
    group: 'Website and QR code',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: 'qr_ready',
    actionPath: '/admin/qr-code',
    reviewIntervalDays: 0,
    legalReference: { ...UP_FSDA, requirementText: 'Reported: the website URL and a scannable QR code shown at the billing counter.' },
  },
  {
    key: 'qr_displayed_at_counter',
    title: 'QR code displayed at the billing counter',
    description: 'The printed QR code is displayed at the billing counter. Confirm manually.',
    group: 'Website and QR code',
    requirementLevel: 'pending_verification',
    proposedLevel: 'legally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: null,
    actionPath: '/admin/qr-code',
    reviewIntervalDays: 90,
    legalReference: { ...UP_FSDA, requirementText: 'Reported: a scannable QR code displayed at the billing counter.' },
  },
  {
    key: 'hospital_disclosures',
    title: 'Hospital pharmacy medicine disclosures',
    description: 'For hospital pharmacies: manufacturer, brand name, generic name, PTR and PTC are recorded for published medicines and the disclosure section is enabled.',
    group: 'Hospital pharmacy',
    requirementLevel: 'pending_verification',
    proposedLevel: 'conditionally_required',
    sourceVerification: 'secondary_source_only',
    appliesTo: 'hospital',
    autoCheck: 'hospital_disclosures',
    actionPath: '/admin/settings',
    reviewIntervalDays: 0,
    legalReference: {
      ...UP_FSDA,
      requirementText:
        'Reported for hospital / nursing-home pharmacies: manufacturer name, brand name, generic name, PTR (price to retailer) and PTC (price to consumer) of medicines.',
    },
  },
  {
    key: 'information_only_website',
    title: 'Website is information-only',
    description:
      'The website does not sell medicines, take orders or prescriptions, or give medical advice, and does not promote prescription-only medicines.',
    group: 'Website and QR code',
    requirementLevel: 'recommended',
    proposedLevel: null,
    sourceVerification: 'secondary_source_only',
    appliesTo: 'all',
    autoCheck: null,
    actionPath: '/admin/compliance',
    reviewIntervalDays: 365,
    legalReference: {
      sourceTitle: 'Drugs and Magic Remedies (Objectionable Advertisements) Act, 1954; draft e-pharmacy rules G.S.R. 817(E), 28 Aug 2018 (never finalised)',
      authority: 'Parliament of India; Ministry of Health and Family Welfare',
      orderNumber: 'G.S.R. 817(E) (draft)',
      publicationDate: '28 Aug 2018 (draft) — reported',
      effectiveDate: 'Not in force',
      applicability: 'All pharmacies operating a website',
      requirementText:
        'No final rules permit online sale of medicines; advertising restrictions apply to listed diseases and prescription drugs. DawaiDesk is therefore built as an information-only directory.',
      url: 'https://egazette.gov.in',
      notes: 'Design safeguard rather than a single mandatory requirement.',
    },
  },
  {
    key: 'annual_document_review',
    title: 'Annual review of licence and registration documents',
    description: 'Check expiry dates and re-confirm licence and pharmacist registration details against the originals.',
    group: 'Records',
    requirementLevel: 'recommended',
    proposedLevel: null,
    sourceVerification: 'not_applicable',
    appliesTo: 'all',
    autoCheck: null,
    actionPath: '/admin/licence',
    reviewIntervalDays: 365,
    legalReference: {
      sourceTitle: 'Good practice',
      authority: '',
      orderNumber: '',
      publicationDate: '',
      effectiveDate: '',
      applicability: 'All pharmacies',
      requirementText: 'Internal good-practice reminder; not a legal requirement.',
      url: '',
      notes: '',
    },
  },
];
