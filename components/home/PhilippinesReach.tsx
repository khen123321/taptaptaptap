import { MapPin } from "lucide-react";
import { getPublicMapMarkers } from "@/lib/map-locations";
import { PhilippinesMap } from "@/components/home/PhilippinesMap";
import { ReachMetrics } from "@/components/home/ReachMetrics";

export async function PhilippinesReach() {
  const markers = await getPublicMapMarkers();
  const totalCities = markers.length;
  const totalBusinesses = markers.reduce((sum, marker) => sum + marker.count, 0);

  return (
    <section className="section-spacing overflow-x-clip theme-section px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mx-auto grid w-full max-w-[1120px] gap-8 lg:translate-x-[110px] lg:grid-cols-[minmax(0,420px)_minmax(0,660px)] lg:items-center lg:justify-center lg:gap-14 xl:translate-x-[160px] xl:gap-16 2xl:translate-x-[170px]">
          <div>
            <p className="mb-3 text-sm font-semibold theme-accent">
              OUR REACH
            </p>
            <h2 className="text-3xl font-bold tracking-normal theme-text sm:text-4xl">
              TapTapTap Across the Philippines
            </h2>
            <p className="mt-4 text-base leading-7 theme-text-secondary sm:text-lg">
              See the cities where TapTapTap is already making connections.
            </p>
            <ReachMetrics cities={totalCities} businesses={totalBusinesses} />
            <p className="mt-4 flex items-start gap-2 text-sm leading-6 theme-text-muted">
              <MapPin className="mt-1 h-4 w-4 shrink-0 theme-accent" aria-hidden />
              Locations are displayed by city or municipality only. Exact customer addresses are never shown.
            </p>
          </div>
          <div className="lg:justify-self-start">
            <PhilippinesMap markers={markers} />
          </div>
        </div>
      </div>
    </section>
  );
}
