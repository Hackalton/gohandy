
"use client";
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { 
    getUserFromFirestore, 
    sendMessageToFirestore, 
    getMessagesFromFirestore,
    getChatId // Helper if needed directly, though sendMessageToFirestore encapsulates it
} from '@/services/firebaseUtils';
import type { User, Message } from '@/lib/mock-data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Send, ArrowLeft, AlertTriangle, Loader2 } from 'lucide-react';
import { filterAbusiveLanguage, FilterAbusiveLanguageResponse } from '@/ai/flows/filter-abusive-language';
import { useToast } from '@/hooks/use-toast';

export default function ChatPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { currentUser } = useAuth();
  
  const chatPartnerIdParam = Array.isArray(params.chatPartnerId) ? params.chatPartnerId[0] : params.chatPartnerId;
  
  const [chatPartner, setChatPartner] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoadingMessages, setIsLoadingMessages] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatPartnerIdParam && typeof chatPartnerIdParam === 'string') {
      getUserFromFirestore(chatPartnerIdParam).then(partner => {
        setChatPartner(partner);
      }).catch(error => console.error("Error fetching chat partner:", error));
    }
  }, [chatPartnerIdParam]);

  useEffect(() => {
    if (currentUser && chatPartner) {
      setIsLoadingMessages(true);
      const currentChatId = [currentUser.id, chatPartner.id].sort((a,b) => a - b).join('_');
      getMessagesFromFirestore(currentChatId).then(fetchedMessages => {
        setMessages(fetchedMessages);
      }).catch(error => {
        console.error("Error fetching messages:", error);
        toast({title: "Error", description: "Could not load messages.", variant: "destructive"});
      }).finally(() => {
        setIsLoadingMessages(false);
      });
    } else if (!currentUser && typeof window !== "undefined") {
      // Redirect to login if not authenticated and currentUser is resolved to null
       if(currentUser === null) router.push('/login');
    } else {
        setIsLoadingMessages(false); // No user or partner, so no messages to load
    }
  }, [currentUser, chatPartner, router, toast]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);


  const handleSendMessage = async () => {
    if (!newMessage.trim() || !currentUser || !chatPartner) return;
    setIsSending(true);

    const filterResult: FilterAbusiveLanguageResponse = await filterAbusiveLanguage({ text: newMessage });
    
    if (filterResult.error) {
      console.error("Error filtering message (from payload):", filterResult.error);
      // Display the specific error message from the server
      toast({ title: "Error Sending", description: filterResult.error, variant: "destructive" });
      setIsSending(false);
      return;
    }

    try {
      const sentMessage = await sendMessageToFirestore(
        currentUser.id, 
        chatPartner.id, 
        filterResult.filteredText, 
        filterResult.isAbusive
      );
      setMessages(prevMessages => [...prevMessages, sentMessage]);
      setNewMessage('');

      if (filterResult.isAbusive) {
        toast({
          title: "Warning: Message Modified",
          description: "Your message was filtered for potentially abusive language.",
          variant: "destructive",
          duration: 5000,
        });
      }
    } catch (error) {
        console.error("Error sending message to Firestore:", error);
        toast({title: "Error", description: "Could not send message.", variant: "destructive"});
    } finally {
        setIsSending(false);
    }
  };
  
  if (currentUser === undefined) { // Auth context still loading
    return (
        <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
    );
  }
  if (!currentUser) { // Auth context loaded, user is null
    return <p className="text-center py-10">Please log in to chat. Redirecting...</p>;
  }


  if (!chatPartner && !isLoadingMessages) { // Done loading messages, but still no partner
    return <p className="text-center py-10">Chat partner not found or could not be loaded.</p>;
  }
  
  const partnerProfilePictureSrc = (chatPartner?.pp && !chatPartner.pp.includes('placehold.co')) ? chatPartner.pp : undefined;

  return (
    <div className="flex flex-col h-[calc(100vh-10rem)] max-w-2xl mx-auto bg-card shadow-xl rounded-lg border">
      <div className="flex items-center p-4 border-b">
        <Button variant="ghost" size="icon" className="mr-2" onClick={() => router.back()}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        {chatPartner ? (
          <>
            <Avatar className="h-10 w-10 mr-3">
              <AvatarImage src={partnerProfilePictureSrc} alt={chatPartner.username} data-ai-hint="person avatar" />
              <AvatarFallback>{(chatPartner.username || '').substring(0, 2).toUpperCase() || '??'}</AvatarFallback>
            </Avatar>
            <h2 className="text-lg font-semibold">{chatPartner.username}</h2>
          </>
        ) : (
          <Loader2 className="h-6 w-6 animate-spin" />
        )}
      </div>

      <div className="flex-grow overflow-y-auto p-4 space-y-4">
        {isLoadingMessages ? (
            <div className="flex justify-center items-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                <p className="ml-3">Loading messages...</p>
            </div>
        ) : messages.length === 0 ? (
            <p className="text-center text-muted-foreground">No messages yet. Start the conversation!</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.senderId === currentUser.id ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-xs lg:max-w-md px-4 py-2 rounded-xl shadow ${
                  msg.senderId === currentUser.id ? 'bg-primary text-primary-foreground' : 'bg-muted'
                }`}
              >
                <p className="text-sm whitespace-pre-wrap">{msg.text}</p>
                <p className={`text-xs mt-1 ${msg.senderId === currentUser.id ? 'text-primary-foreground/70 text-right' : 'text-muted-foreground/70 text-left'}`}>
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
                {msg.isAbusive && msg.senderId === currentUser.id && (
                   <div className="mt-1 flex items-center text-xs text-yellow-500">
                      <AlertTriangle className="w-3 h-3 mr-1" />
                      <span>Filtered</span>
                   </div>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t">
        <div className="flex items-center space-x-2">
          <Input
            type="text"
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && !isSending && handleSendMessage()}
            className="flex-grow"
            disabled={isSending || !chatPartner}
          />
          <Button onClick={handleSendMessage} disabled={isSending || !newMessage.trim() || !chatPartner} className="bg-accent hover:bg-accent/90 text-accent-foreground">
            {isSending ? <Loader2 className="h-5 w-5 animate-spin"/> : <Send className="h-5 w-5" />}
          </Button>
        </div>
      </div>
    </div>
  );
}
