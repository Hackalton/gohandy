
export interface User {
  id: number; // This is the app's internal numeric ID, will be used as string for Firestore doc ID.
  username: string;
  pp: string; // profile picture URL
  isSeller: boolean;
  isAdmin?: boolean; // Added admin flag
  email?: string; 
  phone?: string;
  category?: string; 
  services?: string;
  experience?: number;
  bio?: string;
  address?: string; // Region
}

export interface Project {
  id: number; // Corresponds to User ID (seller's numeric ID)
  img: string; 
  pp: string; 
  cat: string; 
  username: string; 
  // Firestore document ID for projects will be `${userId}_${categorySlug}`
}

export interface Gig {
  gigId: string; // Firestore document ID
  userId: number; // Seller's numeric ID
  cat: string; 
  pp: string; 
  desc: string; 
  price: number;
  star: number; 
  username: string; 
  title: string; 
  location: string; 
  about: string; 
  coverImage?: string; 
  createdAt?: any; // Firestore Timestamp
}

export interface Review {
  reviewId: string; // Firestore document ID
  orderId: string;
  gigId: string;
  reviewerId: number; 
  reviewerUsername: string;
  reviewerProfilePic: string;
  sellerId: number; 
  rating: number; 
  comment: string;
  reviewDate: string; // ISOString (client-side) or Firestore Timestamp
}

export interface Order {
  orderId: string; // Firestore document ID
  gigId: string;
  customerId: number; 
  sellerId: number; 
  gigTitle: string;
  gigCategory: string;
  gigCoverImage: string; 
  customerUsername: string;
  customerProfilePic: string;
  sellerUsername: string;
  sellerProfilePic: string;
  status: 'pending' | 'in progress' | 'pending approval' | 'completed' | 'cancelled';
  orderDate: string; // ISOString (client-side) or Firestore Timestamp
  price: number;
}

export interface Message {
  id: string; // Firestore document ID
  chatId: string; 
  senderId: number;
  receiverId: number;
  text: string;
  timestamp: number; // Milliseconds Unix timestamp (client-side) or Firestore Timestamp
  isAbusive?: boolean; 
}

// Mock data arrays are now removed. Data will be fetched from Firestore.
// Keeping the interfaces for type safety throughout the application.

