import { Link } from 'react-router-dom';
import { MapPin, Star, BadgeCheck, Compass, ArrowRight } from 'lucide-react';
import type { Profile } from '../types';
import { useApp } from '../contexts/AppContext';

export function ProfileCard({ profile }: { profile: Profile }) {
  const { lang, t } = useApp();
  const coverImage = profile.images?.[0]?.image_url || '/assets/samples/highland-vegetables.svg';
  const typeLabel =
    profile.profile_type === 'farmer'
      ? t.directory.farmer
      : profile.profile_type === 'entrepreneur'
      ? t.directory.entrepreneur
      : t.directory.organization;

  const categoryLabel =
    lang === 'si'
      ? profile.category_name_si
      : lang === 'ta'
      ? profile.category_name_ta || profile.category_name_en
      : profile.category_name_en;

  return (
    <article className="group bg-white rounded-2xl border border-[#e2eae2] overflow-hidden shadow-xs hover:shadow-md hover:border-[#c6a34f]/60 transition-all flex flex-col">
      <div className="relative h-48 bg-[#10291b] overflow-hidden">
        <img
          src={coverImage}
          alt={profile.business_name || profile.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#0e2a1b]/90 text-white border border-[#c6a34f]/50">
            {typeLabel}
          </span>
          {profile.is_agri_tourism && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#c6a34f] text-[#0d130f]">
              <Compass className="w-3 h-3" />
              Agri Tourism
            </span>
          )}
        </div>
        {profile.phone_verified && (
          <span
            className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-white/95 text-[#143d27]"
            title={t.profile.verifiedPhone}
          >
            <BadgeCheck className="w-3.5 h-3.5 text-[#143d27]" />
            Verified
          </span>
        )}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs">
          <span className="inline-flex items-center gap-1 font-medium">
            <MapPin className="w-3.5 h-3.5 text-[#c6a34f]" />
            {profile.district}
          </span>
          {profile.avg_rating !== null && profile.rating_count > 0 && (
            <span className="inline-flex items-center gap-1 bg-black/65 px-2.5 py-0.5 rounded-full font-semibold">
              <Star className="w-3.5 h-3.5 text-[#c6a34f] fill-[#c6a34f]" />
              {profile.avg_rating} ({profile.rating_count}{' '}
              {profile.rating_count === 1 ? t.reviews.reviewSingular : t.reviews.reviewsLabel})
            </span>
          )}
        </div>
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8a6d28] mb-1">
            {categoryLabel}
          </p>
          <h3 className="text-lg font-bold text-[#0f2e1d] leading-snug line-clamp-1">
            {profile.business_name || profile.name}
          </h3>
          {profile.business_name && (
            <p className="text-xs text-[#55695c] mt-0.5">{profile.name}</p>
          )}
          <p className="text-sm text-[#394b40] mt-2.5 line-clamp-2">
            {profile.products || profile.services || profile.description}
          </p>
        </div>

        <Link
          to={`/profiles/${profile.id}`}
          className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] text-white text-sm font-semibold transition"
        >
          <span>{t.directory.viewProfile}</span>
          <ArrowRight className="w-4 h-4 text-[#c6a34f]" />
        </Link>
      </div>
    </article>
  );
}
