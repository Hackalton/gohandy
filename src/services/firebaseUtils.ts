
import { db, storage } from '@/lib/firebase'; // Import storage
import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage'; // Storage functions
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc as deleteFirestoreDoc, // Renamed to avoid conflict
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp,
  writeBatch,
  limit,
  setDoc,
  QuerySnapshot,
  DocumentData,
  collectionGroup,
  getCountFromServer
} from 'firebase/firestore';
import type { User, Gig, Project, Order, Review, Message } from '@/lib/mock-data';
import { getRandomImageForCategory } from '@/lib/category-images'; 

// --- Image Upload Utility ---
export const uploadImageToFirebaseStorage = async (
  file: File,
  pathPrefix: string 
): Promise<string> => {
  if (!file) {
    console.error('uploadImageToFirebaseStorage: No file provided for upload.');
    throw new Error('No file provided for upload.');
  }
  console.log(`uploadImageToFirebaseStorage: Starting upload for file "${file.name}" to path prefix "${pathPrefix}"`);

  const fileName = `${Date.now()}_${file.name.replace(/\s+/g, '_')}`; 
  const storageRef = ref(storage, `${pathPrefix}/${fileName}`);
  console.log(`uploadImageToFirebaseStorage: Storage reference created: ${storageRef.fullPath}`);

  try {
    console.log(`uploadImageToFirebaseStorage: Attempting to upload bytes for ${fileName}...`);
    const snapshot = await uploadBytes(storageRef, file);
    console.log(`uploadImageToFirebaseStorage: Upload successful for ${fileName}. Snapshot metadata:`, snapshot.metadata);
    
    console.log(`uploadImageToFirebaseStorage: Attempting to get download URL for ${fileName}...`);
    const downloadURL = await getDownloadURL(snapshot.ref);
    console.log(`uploadImageToFirebaseStorage: Download URL obtained: ${downloadURL}`);
    return downloadURL;
  } catch (error: any) {
    console.error(`uploadImageToFirebaseStorage: Error during upload process for pathPrefix "${pathPrefix}", file "${fileName}":`, error);
    
    let specificMessage = 'An error occurred during file upload.';
    if (error.code === 'storage/unauthorized' || (error.message && error.message.toLowerCase().includes('permission denied'))) {
        specificMessage = 'Permission denied. Check Firebase Storage security rules.';
    } else if (error.code === 'storage/canceled') {
        specificMessage = 'Upload canceled by the user.';
    } else if (error.message && (error.message.toLowerCase().includes('cors') || error.message.toLowerCase().includes('network error') || error.message.toLowerCase().includes('failed to fetch') || error.message.toLowerCase().includes('preflight request doesn\'t pass access control check'))) {
        specificMessage = 'Network error or CORS issue. Ensure CORS is configured for your Firebase Storage bucket (using gsutil) and that your network connection is stable. The preflight request to Firebase Storage may have failed. Check your browser console\'s Network tab for details.';
    } else if (error.message) {
        specificMessage = `Upload failed: ${error.message}`;
    } else if (error.code) {
        specificMessage = `Upload failed with code: ${error.code}`;
    }
    
    console.error("Detailed Firebase Storage Upload Error:", {name: error.name, code: error.code, message: error.message, serverResponse: error.serverResponse});
    throw new Error(specificMessage);
  }
};

const deleteImageFromFirebaseStorage = async (imageUrl: string) => {
  if (!imageUrl || imageUrl.includes('placehold.co') || imageUrl.includes('istockphoto.com') || imageUrl.includes('unsplash.com')) {
    // console.log("Not a user-uploaded Firebase Storage URL or placeholder/stock image, skipping delete:", imageUrl);
    return;
  }
  try {
    const imageRef = ref(storage, imageUrl); 
    await deleteObject(imageRef);
    // console.log("Successfully deleted image from storage:", imageUrl);
  } catch (error: any) {
    if (error.code === 'storage/object-not-found') {
      // console.warn("Image not found in storage, skipping delete:", imageUrl);
    } else {
      console.error("Error deleting image from Firebase Storage:", imageUrl, error);
    }
  }
};


// --- User Functions ---
export const addUserToFirestore = async (
  userIdString: string,
  registrationData: { username: string; email: string; profilePictureFile?: File | null; }
): Promise<User> => {
  const userRef = doc(db, 'users', userIdString);
  let profilePicUrl = 'https://placehold.co/100x100.png';

  if (registrationData.profilePictureFile) {
    console.log("addUserToFirestore: profilePictureFile provided, attempting upload.");
    try {
      profilePicUrl = await uploadImageToFirebaseStorage(registrationData.profilePictureFile, `profile_pictures/${userIdString}`);
      console.log("addUserToFirestore: Profile picture uploaded, URL:", profilePicUrl);
    } catch (error) {
      console.error("addUserToFirestore: Failed to upload profile picture, using default. Error:", error);
      throw error; 
    }
  } else {
    console.log("addUserToFirestore: No profilePictureFile provided, using default placeholder.");
  }

  const userDocumentData: User = {
    id: parseInt(userIdString),
    username: registrationData.username,
    email: registrationData.email.toLowerCase(),
    pp: profilePicUrl,
    isSeller: false,
    isAdmin: false, // New users are not admins by default
    phone: "",
    category: "",
    services: "",
    experience: 0,
    bio: "",
    address: "",
  };

  await setDoc(userRef, userDocumentData);
  console.log("addUserToFirestore: User document created/updated in Firestore for ID:", userIdString);
  
  const newUser: User = { ...userDocumentData };
  return newUser;
};

export const getUserFromFirestore = async (userId: string): Promise<User | null> => {
  if (!userId) return null;
  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    // Ensure isAdmin defaults to false if not present, for older user docs
    const data = userSnap.data();
    return { isAdmin: false, ...data } as User;
  }
  return null;
};

export const getUserByEmailFromFirestore = async (email: string): Promise<User | null> => {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('email', '==', email.toLowerCase()), limit(1));
  const querySnapshot = await getDocs(q);
  if (!querySnapshot.empty) {
    const userDoc = querySnapshot.docs[0];
    // Ensure isAdmin defaults to false if not present
    const data = userDoc.data();
    return { isAdmin: false, ...data } as User;
  }
  return null;
};

export const updateUserInFirestore = async (
  userId: string, 
  userData: Partial<User> & { profilePictureFile?: File | null }
) => {
  const userRef = doc(db, 'users', userId);
  const updateData: Partial<User> = { ...userData }; 
  
  if (updateData.email) {
    updateData.email = updateData.email.toLowerCase();
  }

  delete (updateData as any).profilePictureFile; 

  if (userData.profilePictureFile) {
    console.log("updateUserInFirestore: New profilePictureFile provided, attempting upload for user:", userId);
    try {
      const oldUserSnap = await getDoc(userRef);
      if (oldUserSnap.exists()) {
        const oldPp = oldUserSnap.data().pp;
        await deleteImageFromFirebaseStorage(oldPp); 
      }
      updateData.pp = await uploadImageToFirebaseStorage(userData.profilePictureFile, `profile_pictures/${userId}`);
      console.log("updateUserInFirestore: New profile picture uploaded, URL:", updateData.pp);
    } catch (error) {
      console.error("updateUserInFirestore: Failed to upload new profile picture. Error:", error);
      throw error; 
    }
  } else {
     console.log("updateUserInFirestore: No new profilePictureFile provided for user:", userId);
  }
  
  console.log("updateUserInFirestore: Updating Firestore document for user:", userId, "with data:", updateData);
  await updateDoc(userRef, updateData);
  console.log("updateUserInFirestore: Firestore document updated for user:", userId);
};

export const deleteUserAccountFromFirestore = async (userIdString: string): Promise<void> => {
  const userId = parseInt(userIdString);
  if (isNaN(userId)) {
    console.error("deleteUserAccountFromFirestore: Invalid userId provided:", userIdString);
    throw new Error("Invalid user ID.");
  }
  console.log(`deleteUserAccountFromFirestore: Starting deletion process for user ID: ${userId}`);

  const batch = writeBatch(db);

  // 1. Delete user's gigs and associated project documents
  console.log(`deleteUserAccountFromFirestore: Fetching gigs for user ID: ${userId}`);
  const userGigs = await getGigsByUserIdFromFirestore(userId);
  console.log(`deleteUserAccountFromFirestore: Found ${userGigs.length} gigs for user ID: ${userId}`);
  for (const gig of userGigs) {
    const gigRef = doc(db, 'gigs', gig.gigId);
    batch.delete(gigRef);
    console.log(`deleteUserAccountFromFirestore: Marked gig ${gig.gigId} for deletion.`);

    // Check if other gigs exist for this user in this category before deleting project
    const gigsInCategoryQuery = query(collection(db, 'gigs'), 
                                    where('userId', '==', userId), 
                                    where('cat', '==', gig.cat));
    const gigsInCategorySnapshot = await getDocs(gigsInCategoryQuery);
    // If this is the last gig being deleted in this category for this user (or only one existed)
    if (gigsInCategorySnapshot.docs.filter(d => d.id !== gig.gigId).length === 0) {
        const projectId = `${userId}_${gig.cat.toLowerCase().replace(/\s+/g, '-')}`;
        const projectRef = doc(db, 'projects', projectId);
        batch.delete(projectRef);
        console.log(`deleteUserAccountFromFirestore: Marked project ${projectId} for deletion as no other gigs in category ${gig.cat} by user ${userId}.`);
    }
  }

  // 2. Delete reviews written by the user
  console.log(`deleteUserAccountFromFirestore: Fetching reviews written by user ID: ${userId}`);
  const reviewsQuery = query(collection(db, 'reviews'), where('reviewerId', '==', userId));
  const reviewsSnapshot = await getDocs(reviewsQuery);
  console.log(`deleteUserAccountFromFirestore: Found ${reviewsSnapshot.docs.length} reviews by user ID: ${userId}`);
  reviewsSnapshot.forEach(reviewDoc => {
    batch.delete(reviewDoc.ref);
    console.log(`deleteUserAccountFromFirestore: Marked review ${reviewDoc.id} for deletion.`);
  });
  
  // 3. Delete user's profile picture from Storage
  const userDocRef = doc(db, 'users', userIdString);
  const userDocSnap = await getDoc(userDocRef);
  if (userDocSnap.exists()) {
    const userData = userDocSnap.data() as User;
    if (userData.pp) {
      console.log(`deleteUserAccountFromFirestore: Deleting profile picture ${userData.pp} for user ID: ${userId}`);
      await deleteImageFromFirebaseStorage(userData.pp); // This function handles non-Firebase URLs
    }
    // 4. Delete user document from Firestore
    batch.delete(userDocRef);
    console.log(`deleteUserAccountFromFirestore: Marked user document ${userIdString} for deletion.`);
  } else {
    console.warn(`deleteUserAccountFromFirestore: User document ${userIdString} not found.`);
  }

  // Commit all batched writes
  await batch.commit();
  console.log(`deleteUserAccountFromFirestore: Successfully committed all deletions for user ID: ${userId}`);
};


// --- Gig Functions ---
export const addGigToFirestore = async (
  gigData: Omit<Gig, 'gigId' | 'star' | 'coverImage' | 'createdAt'> 
): Promise<Gig> => {
  const gigsRef = collection(db, 'gigs');
  
  const coverImgUrl = getRandomImageForCategory(gigData.cat);
  console.log(`addGigToFirestore: Assigned cover image for category "${gigData.cat}": ${coverImgUrl}`);

  const dataToSave: Omit<Gig, 'gigId' | 'star' | 'createdAt'> & { star: number; createdAt: any } = {
    userId: gigData.userId,
    cat: gigData.cat,
    pp: gigData.pp,
    desc: gigData.desc,
    price: gigData.price,
    username: gigData.username,
    title: gigData.title,
    location: gigData.location,
    about: gigData.about,
    coverImage: coverImgUrl, 
    star: 0, 
    createdAt: serverTimestamp()
  };
  
  const newGigRef = await addDoc(gigsRef, dataToSave);
  const newGigSnap = await getDoc(newGigRef); 
  
  const newGig: Gig = { 
    ...(newGigSnap.data() as Omit<Gig, 'gigId' | 'createdAt'>), 
    gigId: newGigRef.id, 
    createdAt: (newGigSnap.data()?.createdAt as Timestamp)?.toDate().toISOString() 
  };
   console.log("addGigToFirestore: Gig document created in Firestore with ID:", newGigRef.id);

  const projectId = `${gigData.userId}_${gigData.cat.toLowerCase().replace(/\s+/g, '-')}`;
  const projectRef = doc(db, 'projects', projectId);
  const projectData: Project = {
    id: gigData.userId, 
    img: newGig.coverImage || newGig.pp, 
    pp: newGig.pp,
    cat: newGig.cat, 
    username: newGig.username,
  };
  await setDoc(projectRef, projectData, { merge: true }); 
  console.log("addGigToFirestore: Project document updated/created for ID:", projectId);
  
  return newGig;
};

export const getGigFromFirestore = async (gigId: string): Promise<Gig | null> => {
  if(!gigId) return null;
  const gigRef = doc(db, 'gigs', gigId);
  const gigSnap = await getDoc(gigRef);
  if (gigSnap.exists()) {
    const data = gigSnap.data();
    return { 
      ...data, 
      gigId: gigSnap.id,
      createdAt: (data.createdAt as Timestamp)?.toDate().toISOString()
    } as Gig;
  }
  return null;
};

export const getGigsByUserIdFromFirestore = async (userId: number): Promise<Gig[]> => {
  const gigsRef = collection(db, 'gigs');
  const q = query(gigsRef, where('userId', '==', userId), orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(docSnap => {
    const data = docSnap.data();
    return { 
      ...data, 
      gigId: docSnap.id,
      createdAt: (data.createdAt as Timestamp)?.toDate().toISOString()
    } as Gig
  });
};

export const getAllGigsFromFirestore = async (): Promise<Gig[]> => {
  const gigsRef = collection(db, 'gigs');
  const q = query(gigsRef, orderBy('createdAt', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(docSnap => {
    const data = docSnap.data();
    return { 
      ...data, 
      gigId: docSnap.id,
      createdAt: (data.createdAt as Timestamp)?.toDate().toISOString()
    } as Gig
  });
};

export const getGigByUserIdAndCategoryFromFirestore = async (userId: number, category: string): Promise<Gig | null> => {
  const gigsRef = collection(db, 'gigs');
  const q = query(gigsRef, where('userId', '==', userId), where('cat', '==', category), limit(1));
  const querySnapshot = await getDocs(q);
  if (!querySnapshot.empty) {
    const docSnap = querySnapshot.docs[0];
    const data = docSnap.data();
    return { 
      ...data, 
      gigId: docSnap.id,
      createdAt: (data.createdAt as Timestamp)?.toDate().toISOString()
    } as Gig;
  }
  return null;
};


export const updateGigInFirestore = async (
  gigId: string, 
  gigData: Partial<Gig> 
) => {
  const gigRef = doc(db, 'gigs', gigId);
  const updateData: Partial<Gig> = { ...gigData };

  console.log("updateGigInFirestore: Updating Firestore document for gig:", gigId, "with data:", updateData);
  await updateDoc(gigRef, updateData);
  console.log("updateGigInFirestore: Firestore document updated for gig:", gigId);
  
  const finalGigSnap = await getDoc(gigRef);
  if (finalGigSnap.exists()) {
      const fullGigData = finalGigSnap.data() as Gig;
      const projectId = `${fullGigData.userId}_${fullGigData.cat.toLowerCase().replace(/\s+/g, '-')}`;
      const projectRef = doc(db, 'projects', projectId);
      const projectUpdateData: Partial<Project> = {
          id: fullGigData.userId,
          cat: fullGigData.cat,
          username: fullGigData.username,
          pp: fullGigData.pp,
          img: fullGigData.coverImage || fullGigData.pp,
      };
      await setDoc(projectRef, projectUpdateData, { merge: true });
      console.log("updateGigInFirestore: Project document updated/created for ID:", projectId);
  }
};

export const deleteGigFromFirestore = async (gigId: string, userId: number, category: string) => {
  const gigRef = doc(db, 'gigs', gigId);
  await deleteFirestoreDoc(gigRef);
  console.log("deleteGigFromFirestore: Gig document deleted from Firestore with ID:", gigId);

  const gigsRef = collection(db, 'gigs');
  const q = query(gigsRef, where('userId', '==', userId), where('cat', '==', category), limit(1));
  const snapshot = await getDocs(q);
  
  if (snapshot.empty) {
    const projectId = `${userId}_${category.toLowerCase().replace(/\s+/g, '-')}`;
    const projectRef = doc(db, 'projects', projectId);
    await deleteFirestoreDoc(projectRef);
    console.log("deleteGigFromFirestore: Project document deleted for ID:", projectId);
  } else {
     console.log("deleteGigFromFirestore: Other gigs by user", userId, "in category", category, "exist. Project document not deleted.");
  }
};

// --- Project Functions (for Explore Page) ---
export const getProjectsByCategoryFromFirestore = async (category: string): Promise<Project[]> => {
  const projectsRef = collection(db, 'projects');
  // Category is stored in Title Case in projects, matching the gig.cat field
  const q = query(projectsRef, where('cat', '==', category));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(docSnap => docSnap.data() as Project);
};

// --- Order Functions ---
export const addOrderToFirestore = async (orderData: Omit<Order, 'orderId' | 'orderDate'>): Promise<Order> => {
  const ordersRef = collection(db, 'orders');
  const newOrderRef = await addDoc(ordersRef, { 
    ...orderData, 
    orderDate: serverTimestamp() 
  });
  const newOrderSnap = await getDoc(newOrderRef);
  const newOrder = { 
    ...(newOrderSnap.data() as Omit<Order, 'orderId' | 'orderDate'>), 
    orderId: newOrderRef.id,
    orderDate: (newOrderSnap.data()?.orderDate as Timestamp)?.toDate().toISOString() 
  } as Order;
  return newOrder;
};

export const getOrdersByUserIdFromFirestore = async (userId: number): Promise<Order[]> => {
  const ordersRef = collection(db, 'orders');
  
  // Query for orders where the user is the customer OR the seller
  const customerQuery = query(ordersRef, where('customerId', '==', userId));
  const sellerQuery = query(ordersRef, where('sellerId', '==', userId));

  const [customerSnapshot, sellerSnapshot] = await Promise.all([
    getDocs(customerQuery),
    getDocs(sellerQuery),
  ]);

  const ordersMap = new Map<string, Order>(); 

  const processSnapshot = (snapshot: QuerySnapshot<DocumentData>) => {
    snapshot.docs.forEach(docSnap => {
      if (!ordersMap.has(docSnap.id)) { // Avoid duplicates if a user somehow is both buyer and seller on same order
        const data = docSnap.data();
        ordersMap.set(docSnap.id, {
          ...data,
          orderId: docSnap.id,
          orderDate: (data.orderDate as Timestamp)?.toDate().toISOString()
        } as Order);
      }
    });
  };

  processSnapshot(customerSnapshot);
  processSnapshot(sellerSnapshot);
  
  const allOrders = Array.from(ordersMap.values());
  allOrders.sort((a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()); 

  return allOrders;
};


export const updateOrderInFirestore = async (orderId: string, orderData: Partial<Order>) => {
  const orderRef = doc(db, 'orders', orderId);
  await updateDoc(orderRef, orderData);
};


// --- Review Functions ---
export const addReviewToFirestore = async (reviewData: Omit<Review, 'reviewId' | 'reviewDate'>): Promise<Review> => {
  const reviewsRef = collection(db, 'reviews');
  const newReviewRef = await addDoc(reviewsRef, { ...reviewData, reviewDate: serverTimestamp() });
  
  const newReviewSnap = await getDoc(newReviewRef);
  const newReview = { 
      ...(newReviewSnap.data() as Omit<Review, 'reviewId' | 'reviewDate'>), 
      reviewId: newReviewRef.id,
      reviewDate: (newReviewSnap.data()?.reviewDate as Timestamp)?.toDate().toISOString() 
  } as Review;

  const gigRef = doc(db, 'gigs', reviewData.gigId);
  const gigReviewsQuery = query(collection(db, 'reviews'), where('gigId', '==', reviewData.gigId));
  const gigReviewsSnap = await getDocs(gigReviewsQuery);
  
  let totalRating = 0;
  gigReviewsSnap.docs.forEach(docSnap => {
    totalRating += (docSnap.data() as Review).rating;
  });
  const averageRating = gigReviewsSnap.size > 0 ? parseFloat((totalRating / gigReviewsSnap.size).toFixed(1)) : 0;
  await updateDoc(gigRef, { star: averageRating });

  return newReview;
};

export const getReviewsByGigIdFromFirestore = async (gigId: string): Promise<Review[]> => {
  if (!gigId) return [];
  const reviewsRef = collection(db, 'reviews');
  const q = query(reviewsRef, where('gigId', '==', gigId), orderBy('reviewDate', 'desc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(docSnap => {
     const data = docSnap.data();
     return {
        ...data,
        reviewId: docSnap.id,
        reviewDate: (data.reviewDate as Timestamp)?.toDate().toISOString()
     } as Review;
  });
};

export const checkIfUserReviewedOrderFromFirestore = async (orderId: string, reviewerId: number): Promise<boolean> => {
  const reviewsRef = collection(db, 'reviews');
  const q = query(reviewsRef, where('orderId', '==', orderId), where('reviewerId', '==', reviewerId), limit(1));
  const snapshot = await getDocs(q);
  return !snapshot.empty;
};


// --- Message Functions ---
const getChatId = (userId1: number, userId2: number): string => {
  return [userId1, userId2].sort((a,b) => a - b).join('_');
};

export { getChatId }; 

export const sendMessageToFirestore = async (
  senderId: number, 
  receiverId: number, 
  text: string, 
  isAbusive?: boolean
): Promise<Message> => {
  const chatId = getChatId(senderId, receiverId);
  const chatRef = doc(db, 'chats', chatId);
  const messagesRef = collection(chatRef, 'messages');
  
  const messageDataToSave = { 
    chatId: chatId, 
    senderId: senderId,
    receiverId: receiverId,
    text: text,
    timestamp: serverTimestamp(), 
    isAbusive: isAbusive || false,
  };
  const newMessageRef = await addDoc(messagesRef, messageDataToSave);

  await setDoc(chatRef, { 
    participants: [senderId, receiverId], 
    lastMessageTimestamp: serverTimestamp(),
    lastMessageText: text.substring(0, 50) + (text.length > 50 ? "..." : ""), 
    participantIds: [senderId.toString(), receiverId.toString()] 
  }, { merge: true });

  const returnedMessage: Message = { 
    id: newMessageRef.id, 
    chatId: chatId,
    senderId: senderId,
    receiverId: receiverId,
    text: text,
    timestamp: Date.now(), 
    isAbusive: isAbusive || false,
  }; 
  return returnedMessage;
};

export const getMessagesFromFirestore = async (chatId: string): Promise<Message[]> => {
  if (!chatId) return [];
  const messagesRef = collection(db, 'chats', chatId, 'messages');
  const q = query(messagesRef, orderBy('timestamp', 'asc'));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(docSnap => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      chatId: data.chatId,
      senderId: data.senderId,
      receiverId: data.receiverId,
      text: data.text,
      timestamp: (data.timestamp as Timestamp)?.toMillis() || Date.now(), 
      isAbusive: data.isAbusive
    } as Message;
  });
};

export const getChatsForUserFromFirestore = async (userId: number): Promise<Array<DocumentData & { chatId: string} >> => {
  const chatsRef = collection(db, 'chats');
  const q = query(chatsRef, where('participantIds', 'array-contains', userId.toString()), orderBy('lastMessageTimestamp', 'desc'));
  const querySnapshot: QuerySnapshot<DocumentData> = await getDocs(q);
  
  return querySnapshot.docs.map(docSnap => ({
    chatId: docSnap.id,
    ...docSnap.data()
  }));
};

export const deleteAllDataFromCollections = async (collectionNames: string[]) => {
  const batch = writeBatch(db);
  for (const collectionName of collectionNames) {
    const collectionRef = collection(db, collectionName);
    const snapshot = await getDocs(collectionRef);
    snapshot.docs.forEach(doc => {
      batch.delete(doc.ref);
    });
    console.log(`All documents in ${collectionName} marked for deletion.`);
  }
  await batch.commit();
  console.log("All specified collections cleared.");
};

