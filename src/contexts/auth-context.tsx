
"use client";
import type { User } from '@/lib/mock-data';
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { 
  getUserFromFirestore, 
  getUserByEmailFromFirestore 
} from '@/services/firebaseUtils';

interface AuthContextType {
  currentUser: User | null;
  login: (email: string, /* pass: string */) => Promise<boolean>; // Password check is conceptual for now
  logout: () => void;
  updateCurrentUser: (userData: Partial<User>) => void; // For seller application updates
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // This effect could be used to check for a persisted session if using Firebase Auth
    // For now, we start with no user logged in.
    setIsLoading(false); 
  }, []);

  const login = async (email: string, /* password String, not used with mock */): Promise<boolean> => {
    setIsLoading(true);
    try {
      const userFromDb = await getUserByEmailFromFirestore(email);
      // In a real app, you'd verify the password hash here
      if (userFromDb) {
        setCurrentUser(userFromDb);
        setIsLoading(false);
        return true;
      } else {
        // console.error("Login failed: User not found or password incorrect"); // Removed this line
        setCurrentUser(null);
        setIsLoading(false);
        return false;
      }
    } catch (error) {
      console.error("Error during login:", error);
      setCurrentUser(null);
      setIsLoading(false);
      return false;
    }
  };

  const logout = () => {
    setIsLoading(true); // Or false, depending on if logout is async
    setCurrentUser(null);
    // If using Firebase Auth: await firebaseAuth.signOut();
    setIsLoading(false);
  };
  
  const updateCurrentUser = (userData: Partial<User>) => {
    if (currentUser) {
      setCurrentUser(prevUser => ({ ...prevUser!, ...userData }));
    }
  };

  return (
    <AuthContext.Provider value={{ currentUser, login, logout, updateCurrentUser, isLoading }}>
      {!isLoading ? children : <div className="flex justify-center items-center min-h-screen"><p>Loading application...</p></div>}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
