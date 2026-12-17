import React, { useState } from 'react';
import {
  Utensils,
  Search,
  Filter,
  ShieldCheck,
  AlertTriangle,
  Heart,
  Sparkles,
  Info,
  Droplets,
  Sun,
  CheckCircle2
} from 'lucide-react';
import { EYE_FOODS } from '../data/constants';
import { FoodItem } from '../types';

export const FoodSuggestions: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedDiet, setSelectedDiet] = useState<string>('All');
  const [selectedNutrient, setSelectedNutrient] = useState<string>('All');

  const categories = ['All', 'Vegetables', 'Fruits', 'Nuts & Seeds', 'Proteins'];
  const diets = ['All', 'Vegetarian', 'Vegan', 'Non-Vegetarian'];
  const nutrientsList = ['All', 'Lutein', 'Zeaxanthin', 'Vitamin A', 'Vitamin C', 'Vitamin E', 'Omega-3', 'Zinc'];

  const filteredFoods = EYE_FOODS.filter((food) => {
    const matchesSearch =
      food.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      food.nutrients.some((n) => n.toLowerCase().includes(searchQuery.toLowerCase())) ||
      food.relevance.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory = selectedCategory === 'All' || food.category === selectedCategory;
    const matchesDiet = selectedDiet === 'All' || food.dietType === selectedDiet;
    const matchesNutrient =
      selectedNutrient === 'All' ||
      food.nutrients.some((n) => n.toLowerCase().includes(selectedNutrient.toLowerCase()));

    return matchesSearch && matchesCategory && matchesDiet && matchesNutrient;
  });

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center space-x-2">
          <Utensils className="w-6 h-6 text-emerald-400" />
          <span>Eye-Friendly Nutrition & Healthy Visual Habits</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Evidence-based dietary antioxidants, carotenoids, and habits that support retinal photoreceptor integrity and tear stability.
        </p>
      </div>

      {/* Non-Medical Disclaimer Banner */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200/90 flex items-start space-x-3 shadow-md">
        <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="font-bold text-amber-300">
            Nutritional Wellness Note (Non-Medical Disclaimer)
          </span>
          <p className="text-[11px] leading-relaxed text-slate-300">
            A wholesome diet rich in antioxidants, lutein, and omega-3 fatty acids supports general ocular physiology and tear film quality. <strong>Nutritional recommendations do not replace clinical eye exams or treat refractive errors (myopia/hyperopia) or ocular pathologies.</strong>
          </p>
        </div>
      </div>

      {/* Search & Filtering Bar */}
      <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search foods (e.g. Spinach, Carrots, Lutein, Omega-3)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition"
            />
          </div>

          {/* Diet Filter */}
          <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar">
            {diets.map((diet) => (
              <button
                key={diet}
                onClick={() => setSelectedDiet(diet)}
                className={`px-3 py-2 rounded-xl text-xs whitespace-nowrap font-medium transition ${
                  selectedDiet === diet
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-400 hover:text-white border border-slate-700/60'
                }`}
              >
                {diet}
              </button>
            ))}
          </div>
        </div>

        {/* Nutrient Quick Filters */}
        <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar pt-2 border-t border-slate-800/80">
          <span className="text-[11px] text-slate-400 font-semibold uppercase flex items-center space-x-1 whitespace-nowrap">
            <Filter className="w-3 h-3" />
            <span>Nutrient:</span>
          </span>
          {nutrientsList.map((nutrient) => (
            <button
              key={nutrient}
              onClick={() => setSelectedNutrient(nutrient)}
              className={`px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap font-medium transition ${
                selectedNutrient === nutrient
                  ? 'bg-teal-500 text-slate-950 font-bold'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700/50'
              }`}
            >
              {nutrient}
            </button>
          ))}
        </div>
      </div>

      {/* Food Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredFoods.map((food) => (
          <div
            key={food.id}
            className="rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 p-6 flex flex-col justify-between shadow-xl transition-all duration-200 hover:translate-y-[-2px] space-y-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between">
                <div className="text-4xl p-2 rounded-2xl bg-slate-800/80 border border-slate-700/50 inline-block shadow-inner">
                  {food.icon}
                </div>
                <div className="flex flex-col items-end space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                    {food.category}
                  </span>
                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                      food.dietType === 'Vegan'
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                        : food.dietType === 'Vegetarian'
                        ? 'bg-teal-500/10 text-teal-300 border-teal-500/20'
                        : 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                    }`}
                  >
                    {food.dietType}
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-base font-bold text-white tracking-tight">{food.name}</h3>
                <span className="text-xs font-semibold text-emerald-400 mt-0.5 block">
                  Key: {food.keyNutrient}
                </span>
              </div>

              {/* Relevance */}
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Eye-Health Relevance</span>
                <p className="text-xs text-slate-300 leading-relaxed">{food.relevance}</p>
              </div>

              {/* Nutrients Pills */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {food.nutrients.map((nutrient, i) => (
                  <span
                    key={i}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700/60 font-medium"
                  >
                    {nutrient}
                  </span>
                ))}
              </div>
            </div>

            {/* Serving Suggestion */}
            <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/40 text-[11px] space-y-0.5">
              <span className="font-semibold text-teal-300">🍽️ Serving Idea:</span>
              <p className="text-slate-300 leading-normal">{food.servingSuggestion}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Holistic Visual Ergonomics & Screen Habits Section */}
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-slate-950 border border-slate-800 p-6 shadow-xl space-y-4">
        <h2 className="text-base font-bold text-white flex items-center space-x-2">
          <Sparkles className="w-5 h-5 text-teal-400" />
          <span>Essential Digital Visual Habits Checklist</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-slate-850 border border-slate-800 space-y-1.5">
            <div className="flex items-center space-x-2 text-teal-400 text-xs font-bold">
              <Sun className="w-4 h-4" />
              <span>1. Ambient Lighting</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Match your room brightness to monitor luminosity. Avoid dark rooms with glaring high-brightness screens.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-850 border border-slate-800 space-y-1.5">
            <div className="flex items-center space-x-2 text-cyan-400 text-xs font-bold">
              <Droplets className="w-4 h-4" />
              <span>2. Hydration & Tears</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Drink 2-3 liters of water daily. Adequate systemic hydration maintains aqueous tear volume.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-850 border border-slate-800 space-y-1.5">
            <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>3. Monitor Height</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Top of screen should be at eye level so eyes look slightly downward (15°), exposing less eyeball surface area.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-850 border border-slate-800 space-y-1.5">
            <div className="flex items-center space-x-2 text-amber-400 text-xs font-bold">
              <Heart className="w-4 h-4" />
              <span>4. Conscious Blinking</span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              Take 5 full conscious blinks every hour to distribute lipid secretions across corneal epithelia.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
