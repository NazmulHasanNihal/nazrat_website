import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { trackEvent } from '../lib/tracker';

// Zod Schema for validation
const reviewSchema = z.object({
  rating: z.number().min(1).max(5),
  title: z.string().min(3, "Title must be at least 3 characters").max(100, "Title is too long"),
  content: z.string().min(10, "Review must be at least 10 characters").max(1000, "Review is too long")
});

export default function ProductReviews({ productId }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Auth state
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);

  // React Hook Form
  const { register, handleSubmit, setValue, watch, reset, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: 5,
      title: '',
      content: ''
    }
  });

  const currentRating = watch('rating');

  useEffect(() => {
    fetchReviews();
    checkAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        setUser(session.user);
        fetchProfile(session.user.id);
      } else {
        setUser(null);
        setProfile(null);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [productId]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      setUser(session.user);
      fetchProfile(session.user.id);
    }
  };

  const fetchProfile = async (userId) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', userId)
      .single();
    
    if (!error && data) {
      setProfile(data);
    }
  };

  const fetchReviews = async () => {
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select('*')
        .eq('product_id', productId)
        .eq('status', 'approved')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReviews(data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (formData) => {
    if (!user) return;
    
    try {
      const authorName = profile?.full_name || user.email.split('@')[0];
      
      const { error } = await supabase.from('reviews').insert([
        {
          product_id: productId,
          user_id: user.id,
          rating: formData.rating,
          title: formData.title,
          content: formData.content,
          author_name: authorName
        }
      ]);

      if (error) throw error;

      trackEvent({
        eventName: 'review_submitted',
        productId,
        properties: { rating: formData.rating },
      });

      toast.success("Review submitted! It will appear after moderation.");
      reset(); // clear form
      fetchReviews(); // refresh list
    } catch (err) {
      toast.error(err.message || "Failed to submit review");
    }
  };

  // Helper for stars
  const renderStars = (count) => {
    return (
      <div className="flex gap-1 text-brand-gold">
        {[...Array(5)].map((_, i) => (
          <svg key={i} xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${i < count ? 'fill-current text-brand-gold' : 'text-gray-300'}`} viewBox="0 0 20 20">
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        ))}
      </div>
    );
  };

  return (
    <div className="mt-16 md:mt-24 border-t border-gray-100 pt-16">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
        
        {/* Reviews List */}
        <div className="md:col-span-7 lg:col-span-8 order-2 md:order-1">
          <h2 className="text-2xl md:text-3xl font-serif text-brand-forest mb-8">Customer Reviews</h2>
          
          {loading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-24 bg-gray-100 rounded-sm w-full"></div>
              <div className="h-24 bg-gray-100 rounded-sm w-full"></div>
            </div>
          ) : error ? (
            <p className="text-red-500">Failed to load reviews.</p>
          ) : reviews.length === 0 ? (
            <div className="bg-brand-champagne/60 p-8 text-center rounded-xl border border-brand-gold/20">
              <p className="text-brand-ink mb-2">No reviews yet for this product.</p>
              <p className="text-sm text-brand-muted">Be the first to share your thoughts!</p>
            </div>
          ) : (
            <div className="space-y-8">
              {reviews.map((review) => (
                <div key={review.id} className="border-b border-gray-100 pb-8 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between mb-2">
                    {renderStars(review.rating)}
                    <div className="flex items-center gap-3">
                      {review.status !== 'approved' && (
                        <span className="text-[10px] uppercase tracking-wider font-bold text-yellow-600 bg-yellow-50 px-2 py-0.5 rounded">
                          {review.status || 'Pending'}
                        </span>
                      )}
                      <span className="text-xs text-gray-400 font-medium tracking-wider">
                        {new Date(review.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                  </div>
                  <h4 className="font-medium text-brand-obsidian mb-2">{review.title}</h4>
                  <blockquote className="quote-hanging pl-4 text-brand-ink text-sm leading-relaxed mb-3 font-serif italic">
                    {review.content}”
                  </blockquote>
                  <div className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                    <span>{review.author_name}</span>
                    {review.is_verified_purchase && (
                      <span className="flex items-center text-green-600 gap-1 bg-green-50 px-2 py-0.5 rounded-full">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        Verified Buyer
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Review Form */}
        <div className="md:col-span-5 lg:col-span-4 order-1 md:order-2">
          <div className="bg-brand-champagne/60 p-6 md:p-8 rounded-xl border border-brand-gold/20 sticky top-24 shadow-luxe-soft">
            <h3 className="text-xl font-serif text-brand-forest mb-6">Write a Review</h3>
            
            {!user ? (
              <div className="text-center">
                <p className="text-sm text-gray-600 mb-4">You must be logged in to write a review.</p>
                <a href="/account/login" className="inline-block w-full bg-brand-forest text-white py-3 px-6 text-xs font-semibold tracking-widest uppercase hover:bg-brand-forest/90 transition-colors text-center">
                  Sign In to Review
                </a>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                
                <div>
                  <label className="block text-xs font-medium text-gray-700 tracking-wider uppercase mb-2">Rating</label>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setValue('rating', star, { shouldValidate: true })}
                        className={`transition-colors ${star <= currentRating ? 'text-brand-gold' : 'text-gray-300 hover:text-brand-gold/50'}`}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 fill-current" viewBox="0 0 20 20">
                          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                        </svg>
                      </button>
                    ))}
                  </div>
                  {errors.rating && <p className="text-red-500 text-xs mt-1">{errors.rating.message}</p>}
                </div>

                <div>
                  <label htmlFor="title" className="block text-xs font-medium text-gray-700 tracking-wider uppercase mb-2">Review Title</label>
                  <input
                    type="text"
                    id="title"
                    {...register('title')}
                    className={`w-full px-4 py-3 bg-white border text-sm focus:outline-none focus:ring-1 transition-colors ${errors.title ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-200 focus:border-brand-gold focus:ring-brand-gold'}`}
                    placeholder="Brief summary of your review"
                  />
                  {errors.title && <p className="text-red-500 text-xs mt-1">{errors.title.message}</p>}
                </div>

                <div>
                  <label htmlFor="content" className="block text-xs font-medium text-gray-700 tracking-wider uppercase mb-2">Your Review</label>
                  <textarea
                    id="content"
                    rows={4}
                    {...register('content')}
                    className={`w-full px-4 py-3 bg-white border text-sm focus:outline-none focus:ring-1 transition-colors resize-none ${errors.content ? 'border-red-500 focus:border-red-500 focus:ring-red-500' : 'border-gray-200 focus:border-brand-gold focus:ring-brand-gold'}`}
                    placeholder="Tell us what you liked or didn't like..."
                  />
                  {errors.content && <p className="text-red-500 text-xs mt-1">{errors.content.message}</p>}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-black text-white py-4 px-6 text-xs font-semibold tracking-widest uppercase hover:bg-brand-forest transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit Review'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
