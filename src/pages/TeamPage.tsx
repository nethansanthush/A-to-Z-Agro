import { Link } from 'react-router-dom';
import {
  Users,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  UserCheck,
  Sprout,
  Compass,
  Store,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { PageSeo } from '../components/PageSeo';

export function TeamPage() {
  const { lang, t } = useApp();

  const subtitle =
    lang === 'si'
      ? 'A to Z Agro මෙහෙයවන නායකත්වය සහ අපගේ ශ්‍රී ලාංකේය කෘෂිකාර්මික ප්‍රජාව හඳුනාගන්න.'
      : lang === 'ta'
      ? 'A to Z Agro ஐ வழிநடத்தும் தலைமை மற்றும் எங்கள் இலங்கை வேளாண் சமூகத்தை அறிந்துகொள்ளுங்கள்.'
      : 'Meet the leadership guiding A to Z Agro and the verified agricultural community across Sri Lanka.';

  const communityRoles = [
    {
      icon: Sprout,
      title: lang === 'si' ? 'තහවුරු කළ ගොවීන්' : lang === 'ta' ? 'சரிபார்க்கப்பட்ட விவசாயிகள்' : 'Verified Farmers',
      desc:
        lang === 'si'
          ? 'දිස්ත්‍රික්ක 25 පුරා නැවුම් එළවළු, පළතුරු, තේ, කුළුබඩු සහ කාබනික නිෂ්පාදන සපයන ගොවි මහතුන්.'
          : lang === 'ta'
          ? 'இலங்கையின் 25 மாவட்டங்களிலும் காய்கறிகள், பழங்கள், தேயிலை, மசாலா மற்றும் இயற்கை பொருட்களை வழங்கும் விவசாயிகள்.'
          : 'Independent growers and family farms across all 25 Sri Lankan districts supplying fresh harvest and organic produce.',
      to: '/directory?type=farmer',
    },
    {
      icon: Store,
      title:
        lang === 'si'
          ? 'කෘෂි ව්‍යවසායකයින් සහ සංවිධාන'
          : lang === 'ta'
          ? 'வேளாண் தொழில்முனைவோர் & அமைப்புகள்'
          : 'Agro Entrepreneurs & Organizations',
      desc:
        lang === 'si'
          ? 'අගය එකතු කළ කෘෂි ව්‍යාපාර, පැළ තවාන්, සමුපකාර සහ කෘෂි සේවා සපයන්නන්.'
          : lang === 'ta'
          ? 'மதிப்பு கூட்டப்பட்ட வேளாண் வணிகங்கள், நாற்றங்கால்கள், கூட்டுறவு அமைப்புகள் மற்றும் சேவை வழங்குநர்கள்.'
          : 'Agricultural businesses, nurseries, cooperatives, and agricultural service organizations registered on the platform.',
      to: '/directory?type=entrepreneur',
    },
    {
      icon: Compass,
      title: lang === 'si' ? 'කෘෂි සංචාරක සත්කාරකයින්' : lang === 'ta' ? 'வேளாண் சுற்றுலா வழங்குநர்கள்' : 'Agri-Tourism Hosts',
      desc:
        lang === 'si'
          ? 'ගොවිපළ සංචාර, අධ්‍යාපනික වැඩමුළු සහ පරිසර හිතකාමී ග්‍රාමීය අත්දැකීම් ලබාදෙන ආයතන.'
          : lang === 'ta'
          ? 'பண்ணைச் சுற்றுலா, கல்விப் பட்டறைகள் மற்றும் கிராமிய இயற்கை அனுபவங்களை வழங்கும் வழங்குநர்கள்.'
          : 'Verified estate hosts delivering authentic farm tours, rural agricultural learning, and eco-hospitality.',
      to: '/agri-tourism',
    },
  ];

  return (
    <div className="pb-16">
      <PageSeo
        title="Our Team | A to Z Agro"
        description="Meet D. M. J. Nilan Priya (Founder / Primary Contact) and the verified Sri Lankan agricultural community powering A to Z Agro."
        canonicalPath="/team"
      />

      {/* Team Hero */}
      <section className="bg-[#0e2a1b] text-white py-14 sm:py-20 px-4 border-b border-[#c6a34f]/30">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-[#c6a34f]/50 text-[#e7cf8f] text-xs font-semibold">
            <Users className="w-3.5 h-3.5 text-[#c6a34f]" />
            <span>{t.nav.team}</span>
          </span>
          <h1 className="font-display text-3xl sm:text-5xl font-bold">{t.nav.team}</h1>
          <p className="text-base sm:text-lg text-[#d6e5dc] max-w-2xl mx-auto leading-relaxed">
            {subtitle}
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 space-y-14">
        {/* Leadership Card (Verified Project Record Only) */}
        <section className="max-w-3xl mx-auto">
          <div className="bg-white rounded-3xl border border-[#dce6dc] shadow-md overflow-hidden grid grid-cols-1 md:grid-cols-12">
            <div className="md:col-span-5 bg-gradient-to-br from-[#143d27] to-[#0b1f14] p-8 flex flex-col items-center justify-center text-center space-y-4">
              <img
                src="/assets/logo.jpg"
                alt="A to Z Agro — D. M. J. Nilan Priya"
                className="w-28 h-28 rounded-2xl bg-white object-contain p-1.5 border-2 border-[#c6a34f]/70 shadow-lg"
              />
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-[#c6a34f]/40 text-[#e9d292] text-xs font-semibold">
                <UserCheck className="w-3.5 h-3.5 text-[#c6a34f]" />
                <span>A to Z Agro</span>
              </span>
            </div>

            <div className="md:col-span-7 p-7 sm:p-8 flex flex-col justify-between space-y-5">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#8a6d28]">
                  {lang === 'si'
                    ? 'නිර්මාතෘ / ප්‍රධාන සම්බන්ධතා'
                    : lang === 'ta'
                    ? 'நிறுவனர் / முதன்மைத் தொடர்பு'
                    : 'Founder / Primary Contact'}
                </p>
                <h2 className="text-2xl font-bold text-[#0f2e1d]">{t.contact.ownerName}</h2>
                <p className="text-sm text-[#43564b] leading-relaxed">{t.about.whoWeAreText}</p>
              </div>

              <div className="space-y-2.5 text-sm text-[#2d3e34] border-t border-[#e8efe8] pt-4">
                <p className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#c6a34f] shrink-0 mt-0.5" />
                  <span>{t.contact.addressValue}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#c6a34f] shrink-0" />
                  <a href="tel:0775554515" className="font-semibold text-[#143d27] hover:text-[#8a6d28]">
                    {t.contact.phoneValue}
                  </a>
                </p>
                <p className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#c6a34f] shrink-0" />
                  <a
                    href={`mailto:${t.contact.emailValue}`}
                    className="font-semibold text-[#143d27] hover:text-[#8a6d28] break-all"
                  >
                    {t.contact.emailValue}
                  </a>
                </p>
              </div>

              <div className="pt-1">
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] text-white text-sm font-semibold transition"
                >
                  <span>{t.nav.contact}</span>
                  <ArrowRight className="w-4 h-4 text-[#c6a34f]" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Verified Ecosystem Network */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0f2e1d]">
              {lang === 'si'
                ? 'අපගේ තහවුරු කළ කෘෂිකාර්මික ප්‍රජාව'
                : lang === 'ta'
                ? 'எங்கள் சரிபார்க்கப்பட்ட வேளாண் சமூகம்'
                : 'Our Verified Producer Network'}
            </h2>
            <p className="text-sm sm:text-base text-[#495b50]">{t.hero.description}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {communityRoles.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.to}
                  className="group bg-white rounded-2xl p-6 border border-[#e2eae2] hover:border-[#c6a34f] hover:-translate-y-0.5 hover:shadow-md transition flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="w-11 h-11 rounded-xl bg-[#143d27] text-[#c6a34f] flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-bold text-lg text-[#0f2e1d]">{item.title}</h3>
                    <p className="text-sm text-[#495b50] leading-relaxed">{item.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#143d27] group-hover:text-[#8a6d28]">
                    <span>{t.home.viewAllDirectory}</span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
