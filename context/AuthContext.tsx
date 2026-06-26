
import React, { createContext, useState, useContext, useEffect } from 'react';
import { User, Role } from '../types';
import { supabase } from '../supabaseClient';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Convierte la sesión de Supabase en un objeto User de nuestra app
  const parseUserFromSession = (sessionUser: any): User => {
      const metadata = sessionUser.user_metadata || {};
      // Intentar recuperar el último rol conocido de localStorage para evitar redirecciones incorrectas
      const savedRole = localStorage.getItem(`nexus_user_role_${sessionUser.id}`) as Role;
      
      return {
          id: sessionUser.id,
          email: sessionUser.email!,
          // Usamos el nombre del metadata, o el email si no hay nombre
          name: metadata.name || sessionUser.email!.split('@')[0],
          // Usamos el rol guardado o 'cashier' por defecto
          role: savedRole || 'cashier' 
      };
  };

  // Función asíncrona que busca el rol real en la BD y actualiza el estado
  // NO bloquea la UI principal
  const syncUserProfile = async (userId: string, currentUserState: User) => {
      try {
          const { data, error } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', userId)
              .single();

          if (data && !error) {
              const newRole = (data.role as Role) || 'cashier';
              
              // Guardamos el rol en localStorage para la próxima recarga
              localStorage.setItem(`nexus_user_role_${userId}`, newRole);

              // Solo actualizamos si encontramos información extra o diferente
              if (newRole !== currentUserState.role || data.name !== currentUserState.name) {
                  setUser(prev => ({
                      ...prev!,
                      name: data.name || prev?.name || 'Usuario',
                      role: newRole
                  }));
              }
          }
      } catch (e) {
          console.warn("Background profile sync failed (using session defaults):", e);
      }
  };

  useEffect(() => {
      let mounted = true;

      const initializeAuth = async () => {
          try {
             // 1. Verificamos sesión localmente (muy rápido)
             const { data: { session }, error } = await supabase.auth.getSession();
             
             if (session?.user && mounted) {
                 // 2. ESTRATEGIA OPTIMISTA:
                 // Creamos el usuario con los datos que YA tenemos. No esperamos a la DB.
                 const optimisticUser = parseUserFromSession(session.user);
                 setUser(optimisticUser);
                 
                 // 3. Liberamos la UI inmediatamente
                 setIsLoading(false);

                 // 4. En segundo plano (Background), buscamos el rol real
                 syncUserProfile(session.user.id, optimisticUser);
             } else {
                 if (mounted) {
                     setUser(null);
                     setIsLoading(false);
                 }
             }
          } catch (error) {
              console.error("Error crítico auth:", error);
              if (mounted) {
                  setUser(null);
                  setIsLoading(false);
              }
          }
      };

      initializeAuth();

      // Listener de eventos de Auth
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
          if (!mounted) return;

          if (event === 'SIGNED_IN' && session?.user) {
              const optimisticUser = parseUserFromSession(session.user);
              setUser(optimisticUser);
              setIsLoading(false); // Asegurar que quite el loader
              syncUserProfile(session.user.id, optimisticUser);
          } else if (event === 'SIGNED_OUT') {
              setUser(null);
              setIsLoading(false);
          }
      });

      return () => {
          mounted = false;
          subscription.unsubscribe();
      };
  }, []);

  const login = async (email: string, password: string) => {
    try {
        const { error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            console.error("Login Error:", error.message);
            return false;
        }
        return true;
    } catch (e) {
        console.error("Login Exception", e);
        return false;
    }
  };

  const logout = async () => {
    try {
        await supabase.auth.signOut();
        setUser(null);
    } catch (error) {
        console.error("Error logging out", error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, login, logout, isLoading }}>
      {children}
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
