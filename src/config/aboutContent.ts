export interface BilingualText {
  en: string;
  as: string;
}

export interface AboutHistoryMilestone {
  year: string;
  title: BilingualText;
  text: BilingualText;
}

export interface AboutFacilityConfig {
  id: string;
  enabled: boolean;
  icon:
    | 'BookOpen'
    | 'Bus'
    | 'Building2'
    | 'Compass'
    | 'Trophy'
    | 'ShieldCheck'
    | 'Sparkles';
  colorTheme: 'blue' | 'teal' | 'amber' | 'emerald' | 'violet' | 'rose';
  title: BilingualText;
  text: BilingualText;
}

export interface AboutContentConfig {
  hero: {
    breadcrumbHome: BilingualText;
    breadcrumbCurrent: BilingualText;
    title: BilingualText;
  };
  stats: {
    establishedYear: number;
    studentCount: number;
    teacherCount: number;
    classRange: BilingualText;
    streams: BilingualText;
    labels: {
      established: BilingualText;
      students: BilingualText;
      teachers: BilingualText;
      classes: BilingualText;
      streams: BilingualText;
    };
  };
  overview: {
    eyebrow: BilingualText;
    heading: BilingualText;
    text: BilingualText;
    photoUrl: string;
    photoPlaceholderCaption: BilingualText;
  };
  visionMission: {
    eyebrow: BilingualText;
    heading: BilingualText;
    vision: {
      title: BilingualText;
      text: BilingualText;
    };
    mission: {
      title: BilingualText;
      text: BilingualText;
    };
  };
  history: {
    eyebrow: BilingualText;
    heading: BilingualText;
    items: AboutHistoryMilestone[];
  };
  principalSection: {
    eyebrow: BilingualText;
    readMore: BilingualText;
    showLess: BilingualText;
  };
  facilitiesSection: {
    eyebrow: BilingualText;
    heading: BilingualText;
    items: AboutFacilityConfig[];
  };
  affiliationSection: {
    eyebrow: BilingualText;
    heading: BilingualText;
    udiseLabel: BilingualText;
    boardLabel: BilingualText;
    recognitionLabel: BilingualText;
    recognitionValue: BilingualText;
  };
  cta: {
    sessionLabel: BilingualText;
    title: BilingualText;
    description: BilingualText;
    applyButton: BilingualText;
    contactButton: BilingualText;
  };
  meta: {
    titleSuffix: BilingualText;
  };
}

/**
 * Single editable source of bilingual (/about) institutional profile copy and metrics.
 * School identity fields (schoolName, udiseCode, boardAffiliation, address, session, principal)
 * are consumed from getSchoolInfo() so there is never a duplicate copy.
 * In VITE_API_MODE=rest, these fields can be overridden directly from ERP Website Settings.
 */
export const ABOUT_CONTENT: AboutContentConfig = {
  hero: {
    breadcrumbHome: {
      en: 'Home',
      as: 'মূল পৃষ্ঠা',
    },
    breadcrumbCurrent: {
      en: 'About Us',
      as: 'আমাৰ বিষয়ে',
    },
    title: {
      en: 'About Our School',
      as: 'আমাৰ বিদ্যালয়ৰ বিষয়ে',
    },
  },
  stats: {
    establishedYear: 2024,
    studentCount: 805,
    teacherCount: 41,
    classRange: {
      en: 'Ankur to HS 2nd Year',
      as: 'অংকুৰৰ পৰা দ্বাদশ শ্ৰেণীলৈ',
    },
    streams: {
      en: 'Arts, Science, Commerce',
      as: 'কলা, বিজ্ঞান, বাণিজ্য',
    },
    labels: {
      established: {
        en: 'Established',
        as: 'প্ৰতিষ্ঠা বৰ্ষ',
      },
      students: {
        en: 'Students',
        as: 'ছাত্ৰ-ছাত্ৰী',
      },
      teachers: {
        en: 'Teachers',
        as: 'শিক্ষক-শিক্ষয়িত্ৰী',
      },
      classes: {
        en: 'Classes',
        as: 'শ্ৰেণীসমূহ',
      },
      streams: {
        en: 'Streams',
        as: 'শাখাসমূহ',
      },
    },
  },
  overview: {
    eyebrow: {
      en: 'Who We Are',
      as: 'বিদ্যালয় পৰিচয়',
    },
    heading: {
      en: 'Institutional Overview',
      as: 'প্ৰতিষ্ঠানিক পৰিচয়',
    },
    text: {
      en: 'Gopinath Bordoloi Sr. Sec. School, Paglahat is a Government recognised private senior secondary school in Dhubri district, Assam, affiliated to ASSEB (SEBA and AHSEC). The school offers education from Pre-Primary (Ankur) to Higher Secondary (HS 2nd Year) with Arts, Science and Commerce streams, in a safe, disciplined and caring environment.',
      as: 'গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুল, পাগলাহাট অসমৰ ধুবুৰী জিলাৰ এখন চৰকাৰ স্বীকৃত বেচৰকাৰী উচ্চতৰ মাধ্যমিক বিদ্যালয়, যি ASSEB (SEBA আৰু AHSEC)ৰ অধীনত পৰিচালিত। বিদ্যালয়খনত অংকুৰৰ পৰা দ্বাদশ শ্ৰেণীলৈ কলা, বিজ্ঞান আৰু বাণিজ্য শাখাত শিক্ষাদান কৰা হয়।',
    },
    photoUrl: '',
    photoPlaceholderCaption: {
      en: 'Campus Heritage & Learning Environment',
      as: 'বিদ্যালয় চৌহদ আৰু শৈক্ষিক পৰিৱেশ',
    },
  },
  visionMission: {
    eyebrow: {
      en: 'Guiding Purpose',
      as: 'মাৰ্গদৰ্শক আদৰ্শ',
    },
    heading: {
      en: 'Vision & Mission',
      as: 'দৃষ্টিভংগী আৰু লক্ষ্য',
    },
    vision: {
      title: {
        en: 'Our Vision',
        as: 'আমাৰ দৃষ্টিভংগী',
      },
      text: {
        en: 'To nurture confident, ethical and curious learners who grow into responsible citizens and contribute to society.',
        as: 'আত্মবিশ্বাসী, নৈতিক আৰু জিজ্ঞাসু শিক্ষাৰ্থী গঢ়ি তোলা, যি দায়িত্বশীল নাগৰিক হিচাপে সমাজৰ সেৱা কৰিব।',
      },
    },
    mission: {
      title: {
        en: 'Our Mission',
        as: 'আমাৰ লক্ষ্য',
      },
      text: {
        en: 'To provide quality education with strong values, discipline and care for every child, from the earliest years to senior secondary level.',
        as: 'প্ৰতিজন শিশুৰ বাবে অংকুৰৰ পৰা দ্বাদশ শ্ৰেণীলৈকে মূল্যবোধ, অনুশাসন আৰু যত্নসহ গুণগত শিক্ষা প্ৰদান কৰা।',
      },
    },
  },
  history: {
    eyebrow: {
      en: 'Our Journey',
      as: 'বিদ্যালয়ৰ যাত্ৰা',
    },
    heading: {
      en: 'Our History',
      as: 'আমাৰ ইতিহাস',
    },
    items: [
      {
        year: '2024',
        title: {
          en: 'School Established',
          as: 'বিদ্যালয়ৰ প্ৰতিষ্ঠা',
        },
        text: {
          en: 'Gopinath Bordoloi Sr. Sec. School began its journey at Paglahat to serve the children of Bahakati and nearby villages.',
          as: 'বাহাকাটী আৰু ওচৰৰ গাঁৱৰ শিশুসকলৰ সেৱাৰ বাবে পাগলাহাটত গোপীনাথ বৰদলৈ ছিনিয়ৰ ছেকেণ্ডাৰী স্কুলৰ যাত্ৰা আৰম্ভ হয়।',
        },
      },
    ],
  },
  principalSection: {
    eyebrow: {
      en: "Principal's Message",
      as: 'অধ্যক্ষৰ বাৰ্তা',
    },
    readMore: {
      en: 'Read more',
      as: 'অধিক পঢ়ক',
    },
    showLess: {
      en: 'Show less',
      as: 'কমকৈ চাওক',
    },
  },
  facilitiesSection: {
    eyebrow: {
      en: 'Campus Life',
      as: 'চৌহদ আৰু সুবিধা',
    },
    heading: {
      en: 'School Facilities',
      as: 'বিদ্যালয়ৰ সুবিধাসমূহ',
    },
    items: [
      {
        id: 'library',
        enabled: true,
        icon: 'BookOpen',
        colorTheme: 'blue',
        title: {
          en: 'Library',
          as: 'পুথিভঁৰাল',
        },
        text: {
          en: 'A quiet study space providing textbooks and reading materials to encourage regular reading habits.',
          as: 'নিয়মীয়া অধ্যয়নৰ অভ্যাস গঢ়িবলৈ পাঠ্যপুথি আৰু সহায়ক গ্ৰন্থৰ শান্ত অধ্যয়ন কক্ষ।',
        },
      },
      {
        id: 'transport',
        enabled: true,
        icon: 'Bus',
        colorTheme: 'teal',
        title: {
          en: 'Transport',
          as: 'পৰিবহণ সেৱা',
        },
        text: {
          en: 'Dedicated school transport service connecting Bahakati, Paglahat, and surrounding areas safely.',
          as: 'বাহাকাটী, পাগলাহাট আৰু ওচৰ-পাঁজৰৰ অঞ্চলসমূহক নিৰাপদে সংযোগ কৰা বিদ্যালয় পৰিবহণ সেৱা।',
        },
      },
      {
        id: 'hostel',
        enabled: true,
        icon: 'Building2',
        colorTheme: 'amber',
        title: {
          en: 'Hostel',
          as: 'ছাত্ৰাৱাস',
        },
        text: {
          en: 'Supervised residential facility offering a disciplined study routine and caring campus environment.',
          as: 'শৃংখলাবদ্ধ অধ্যয়নৰ সময়সূচী আৰু যত্নশীল পৰিৱেশসহ সুৰক্ষিত আৱাসিক সুবিধা।',
        },
      },
      {
        id: 'playground',
        enabled: true,
        icon: 'Compass',
        colorTheme: 'emerald',
        title: {
          en: 'Playground',
          as: 'খেলপথাৰ',
        },
        text: {
          en: 'Spacious open ground supporting morning assembly, physical fitness, and outdoor student games.',
          as: 'প্ৰাতঃসভা, শাৰীৰিক অনুশীলন আৰু বাহিৰা খেলা-ধূলাৰ বাবে মুকলি খেলপথাৰ।',
        },
      },
      {
        id: 'sports-cultural',
        enabled: true,
        icon: 'Trophy',
        colorTheme: 'violet',
        title: {
          en: 'Sports and Cultural Activities',
          as: 'ক্ৰীড়া আৰু সাংস্কৃতিক কাৰ্যসূচী',
        },
        text: {
          en: 'Co-curricular programmes in athletics, music, recitation, and literary events for all-round growth.',
          as: 'ছাত্ৰ-ছাত্ৰীৰ সৰ্বাঙ্গীন বিকাশৰ বাবে ক্ৰীড়া, সংগীত, আবৃত্তি আৰু সাহিত্য-সাংস্কৃতিক অনুষ্ঠান।',
        },
      },
      {
        id: 'safe-campus',
        enabled: true,
        icon: 'ShieldCheck',
        colorTheme: 'rose',
        title: {
          en: 'Safe Campus',
          as: 'সুৰক্ষিত চৌহদ',
        },
        text: {
          en: 'Clean drinking water, gated campus supervision, and attentive care throughout school hours.',
          as: 'বিশুদ্ধ খোৱাপানী, সুৰক্ষিত চৌহদ আৰু বিদ্যালয়ৰ সময়ছোৱাত শিক্ষকৰ নিৰৱচ্ছিন্ন তদাৰক।',
        },
      },
    ],
  },
  affiliationSection: {
    eyebrow: {
      en: 'Official Credentials',
      as: 'চৰকাৰী তথ্য',
    },
    heading: {
      en: 'Affiliation & Recognition',
      as: 'সংযুক্তি আৰু স্বীকৃতি',
    },
    udiseLabel: {
      en: 'UDISE Code',
      as: 'UDISE+ ক’ড',
    },
    boardLabel: {
      en: 'Board Affiliation',
      as: 'ব’ৰ্ড সংযুক্তি',
    },
    recognitionLabel: {
      en: 'Recognition',
      as: 'বিদ্যালয়ৰ স্বীকৃতি',
    },
    recognitionValue: {
      en: 'Govt. Recognized Private Senior Secondary School',
      as: 'চৰকাৰ স্বীকৃত বেচৰকাৰী উচ্চতৰ মাধ্যমিক বিদ্যালয়',
    },
  },
  cta: {
    sessionLabel: {
      en: 'Academic Session',
      as: 'শিক্ষাবৰ্ষ',
    },
    title: {
      en: 'Admissions Open',
      as: 'নামভৰ্তি চলি আছে',
    },
    description: {
      en: 'Apply online for the current academic session or contact the school office for admission guidance.',
      as: 'বৰ্তমান শিক্ষাবৰ্ষত অনলাইন নামভৰ্তিৰ বাবে আবেদন কৰক অথবা বিদ্যালয়ৰ কাৰ্যালয়ত যোগাযোগ কৰক।',
    },
    applyButton: {
      en: 'Apply for Admission',
      as: 'নামভৰ্তিৰ বাবে আবেদন',
    },
    contactButton: {
      en: 'Contact Office',
      as: 'যোগাযোগ কৰক',
    },
  },
  meta: {
    titleSuffix: {
      en: 'About Our School',
      as: 'আমাৰ বিদ্যালয়ৰ বিষয়ে',
    },
  },
};
