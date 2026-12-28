import { useState, useEffect, useId } from "react";
import { BiSearch, BiCurrentLocation } from "react-icons/bi";
import { getCitySuggestions } from "../services/api-service";
import type { Units, CitySuggestion } from "../types";

export default function Inputs({
  setCity,
  setCoords,
  units,
  setUnits,
}: {
  readonly setCity: (city: string) => void;
  readonly setCoords: (coords: { lat: number; lon: number }) => void;
  readonly units: Units;
  readonly setUnits: (units: Units) => void;
}) {
  const [cityName, setCityName] = useState("");
  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const listId = useId();
  const expanded = showSuggestions && suggestions.length > 0;
  const activeId =
    expanded && selectedIndex >= 0 ? `${listId}-${selectedIndex}` : undefined;

  useEffect(() => {
    if (activeId) {
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeId]);

  // Debounced search for suggestions
  useEffect(() => {
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      if (cityName.trim().length >= 2) {
        try {
          const results = await getCitySuggestions(
            cityName.trim(),
            controller.signal,
          );
          setSuggestions(results);
        } catch (err) {
          if (err instanceof Error && err.name === "AbortError") return;
          throw err;
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    }, 300); // Wait 300ms after user stops typing

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [cityName]);

  const closeSuggestions = () => {
    setShowSuggestions(false);
    setSelectedIndex(-1);
  };

  const handleSelectSuggestion = (suggestion: CitySuggestion) => {
    setGeoError(null);
    if (!suggestion.name) {
      throw new Error("wrong suggestion.name");
    }
    setCity(suggestion.name);
    setCityName("");
    setSuggestions([]);
    closeSuggestions();
  };

  const handleSearchClick = () => {
    const trimmed = cityName.trim();
    if (trimmed) {
      setGeoError(null);
      setCity(trimmed);
      setCityName("");
      setSuggestions([]);
      closeSuggestions();
    }
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setGeoError("Geolocation is not supported by your browser.");
      return;
    }
    setGeoLoading(true);
    setGeoError(null);
    // Geolocation is required to fetch weather data for the user's current location
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (
          Number.isNaN(position.coords.latitude) ||
          position.coords.latitude < -90 ||
          position.coords.latitude > 90
        ) {
          setGeoLoading(false);
          setGeoError("Invalid latitude value");
          return;
        }

        if (
          Number.isNaN(position.coords.longitude) ||
          position.coords.longitude < -180 ||
          position.coords.longitude > 180
        ) {
          setGeoLoading(false);
          setGeoError("Invalid longitude value");
          return;
        }
        setCoords({
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        });
        setGeoLoading(false);
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            "Location access denied. Please allow it in your browser settings.",
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError("Location unavailable. Try searching manually.");
        } else {
          setGeoError("Could not get your location. Try searching manually.");
        }
      },
      { timeout: 10000 },
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      if (expanded && selectedIndex >= 0 && suggestions[selectedIndex]) {
        handleSelectSuggestion(suggestions[selectedIndex]);
      } else {
        handleSearchClick();
      }
    } else if (e.key === "ArrowDown" && suggestions.length > 0) {
      setShowSuggestions(true);
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : prev,
      );
    } else if (e.key === "ArrowUp" && expanded) {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === "Escape") {
      closeSuggestions();
    }
  };

  return (
    <div className="my-4 mx-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative w-full group">
        <div className="flex w-full items-center overflow-hidden rounded-xl border border-white/10 bg-white/10">
          <input
            role="combobox"
            aria-label="Search by city"
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls={expanded ? listId : undefined}
            aria-activedescendant={activeId}
            onBlur={closeSuggestions}
            value={cityName}
            onChange={(e) => {
              setCityName(e.currentTarget.value);
              setSuggestions([]);
              setSelectedIndex(-1);
              setShowSuggestions(true);
            }}
            onKeyDown={handleKeyDown}
            type="text"
            placeholder="Search by city..."
            className="w-full bg-transparent px-3 py-2 text-sm text-white placeholder:text-white/60 sm:text-base"
          />
          <button
            type="button"
            onClick={handleGeolocate}
            disabled={geoLoading}
            className="flex items-center justify-center px-3 py-2 text-white/90 hover:bg-white/10 disabled:opacity-50"
            aria-label="Use my location"
            title="Get weather for your current location"
          >
            <BiCurrentLocation
              size={22}
              className={geoLoading ? "animate-spin" : ""}
            />
          </button>

          <button
            type="button"
            onClick={handleSearchClick}
            className="flex items-center justify-center px-3 py-2 text-white/90 hover:bg-white/10"
            aria-label="Search"
          >
            <BiSearch size={22} />
          </button>
        </div>
        {/* Tooltip */}
        <div className="absolute z-20 right-16 bottom-full mb-2 w-56 rounded-md bg-black/80 px-2 py-1 text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity">
          Get weather for your location (optional), or search by city.
        </div>
        {geoError && <p className="mt-1 text-xs text-red-300">{geoError}</p>}

        {/* Suggestions dropdown */}
        {expanded && (
          <div
            id={listId}
            role="listbox"
            aria-label="City suggestions"
            className="absolute z-10 mt-1 w-full rounded-xl border border-white/10 bg-gray-800/95 backdrop-blur-sm shadow-lg max-h-60 overflow-y-auto"
          >
            {suggestions.map((suggestion, index) => (
              <button
                type="button"
                tabIndex={-1}
                role="option"
                id={`${listId}-${index}`}
                aria-selected={index === selectedIndex}
                onMouseDown={(event) => event.preventDefault()}
                key={`${suggestion.lat}-${suggestion.lon}`}
                onClick={() => handleSelectSuggestion(suggestion)}
                className={`block w-full cursor-pointer text-left px-4 py-2.5 text-sm text-white hover:bg-white/10 transition-colors border-b border-white/5 last:border-b-0 ${
                  index === selectedIndex ? "bg-white/20 outline-2 -outline-offset-2 outline-white" : ""
                }`}
              >
                <span className="block font-medium">{suggestion.name}</span>
                <span className="block text-xs text-white/60">
                  {suggestion.state && `${suggestion.state}, `}
                  {suggestion.country}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-center gap-2 text-white">
        <button
          aria-pressed={units === "metric"}
          className="rounded-full bg-white/10 px-3 py-1 text-sm hover:bg-white/15 aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-slate-900"
          onClick={() => setUnits("metric")}
        >
          °C
        </button>
        <span className="text-white/60">|</span>
        <button
          aria-pressed={units === "imperial"}
          className="rounded-full bg-white/10 px-3 py-1 text-sm hover:bg-white/15 aria-pressed:bg-white aria-pressed:font-semibold aria-pressed:text-slate-900"
          onClick={() => setUnits("imperial")}
        >
          °F
        </button>
      </div>
    </div>
  );
}
