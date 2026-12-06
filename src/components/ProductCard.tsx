import { Link } from 'react-router-dom';
import { Leaf, MapPin, ShoppingBag, User, ArrowRight, Star } from 'lucide-react';
import type { ProductItem } from '../types';
import { useApp } from '../contexts/AppContext';

interface ProductCardProps {
  product: ProductItem;
  showProducerLink?: boolean;
  onOrderProduct?: (product: ProductItem) => void;
}

export function ProductCard({ product, showProducerLink = true, onOrderProduct }: ProductCardProps) {
  const { lang, t } = useApp();
  const coverImage = product.images?.[0]?.image_url || '/assets/samples/highland-vegetables.svg';
  const categoryLabel =
    lang === 'si'
      ? product.category_name_si
      : lang === 'ta'
      ? product.category_name_ta || product.category_name_en
      : product.category_name_en;

  const cultivationBadge =
    product.cultivation_type === 'organic'
      ? { label: t.myProducts.cultivation.organic, cls: 'bg-emerald-700 text-white' }
      : product.cultivation_type === 'natural'
      ? { label: t.myProducts.cultivation.natural, cls: 'bg-[#143d27] text-[#e9d292]' }
      : { label: t.myProducts.cultivation.conventional, cls: 'bg-[#eef4ef] text-[#143d27]' };

  return (
    <article className="group bg-white rounded-2xl border border-[#e2eae2] overflow-hidden shadow-xs hover:shadow-md hover:border-[#c6a34f]/60 transition-all flex flex-col">
      <Link to={`/products/${product.id}`} className="relative h-44 bg-[#10291b] overflow-hidden block">
        <img
          src={coverImage}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${cultivationBadge.cls}`}>
            <Leaf className="w-3 h-3 text-[#c6a34f]" />
            {cultivationBadge.label}
          </span>
        </div>
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white gap-2">
          <span className="text-lg font-bold">
            LKR {product.price.toLocaleString()}{' '}
            <span className="text-xs font-normal text-white/85">/ {product.unit}</span>
          </span>
          <span className="text-[11px] bg-black/55 px-2.5 py-0.5 rounded-full whitespace-nowrap">
            {t.myProducts.availableLabel}: {product.available_quantity} {product.quantity_unit || product.unit}
          </span>
        </div>
      </Link>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#8a6d28]">
            {categoryLabel}
          </p>
          <Link to={`/products/${product.id}`} className="block">
            <h3 className="text-lg font-bold text-[#0f2e1d] leading-snug line-clamp-1 hover:text-[#143d27]">
              {product.name}
            </h3>
          </Link>
          <p className="text-sm text-[#394b40] line-clamp-2">{product.description}</p>
          {product.contact_order_info && (
            <p className="text-xs text-[#55695c] bg-[#f7faf7] rounded-lg px-2.5 py-1.5 border border-[#e3eae3]">
              {product.contact_order_info}
            </p>
          )}
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#eef2ee]">
          {showProducerLink && (product.profile_business_name || product.profile_name) && (
            <Link
              to={`/profiles/${product.profile_id}`}
              className="flex items-center justify-between gap-2 text-xs text-[#143d27] hover:text-[#8a6d28] font-medium"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <User className="w-3.5 h-3.5 text-[#c6a34f] shrink-0" />
                <span className="truncate font-semibold">
                  {product.profile_business_name || product.profile_name}
                </span>
              </span>
              <span className="inline-flex items-center gap-2 shrink-0">
                {product.profile_avg_rating !== null &&
                  product.profile_avg_rating !== undefined &&
                  (product.profile_rating_count ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-0.5 text-[#8a6d28] font-bold">
                      <Star className="w-3 h-3 text-[#c6a34f] fill-[#c6a34f]" />
                      {product.profile_avg_rating} ({product.profile_rating_count})
                    </span>
                  )}
                {product.profile_district && (
                  <span className="inline-flex items-center gap-1 text-[#55695c]">
                    <MapPin className="w-3 h-3" />
                    {product.profile_district}
                  </span>
                )}
              </span>
            </Link>
          )}

          {onOrderProduct ? (
            <div className="grid grid-cols-2 gap-2">
              <Link
                to={`/products/${product.id}`}
                className="inline-flex items-center justify-center gap-1 py-2.5 px-3 rounded-xl border border-[#cfdcd0] hover:bg-[#eef4ef] text-[#143d27] text-xs font-semibold transition"
              >
                {t.myProducts.viewDetails}
              </Link>
              <button
                type="button"
                onClick={() => onOrderProduct(product)}
                className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] text-white text-xs font-semibold transition"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#c6a34f]" />
                <span>{t.myProducts.orderProduct}</span>
              </button>
            </div>
          ) : (
            <Link
              to={`/products/${product.id}`}
              className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#143d27] hover:bg-[#0d2a1a] text-white text-sm font-semibold transition"
            >
              <span>{t.myProducts.viewDetails} & {t.myProducts.orderProduct}</span>
              <ArrowRight className="w-4 h-4 text-[#c6a34f]" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
