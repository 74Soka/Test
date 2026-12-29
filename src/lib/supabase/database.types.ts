// Types de la base, générés par Supabase à partir du projet.
// À régénérer après chaque migration :
//   npx supabase gen types typescript --project-id <id> --schema public > src/lib/supabase/database.types.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      abonnements_push: {
        Row: {
          appareil: string | null
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          appareil?: string | null
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          appareil?: string | null
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      absences_habituelles: {
        Row: {
          au: string
          client_id: string
          created_at: string
          du: string
          id: string
        }
        Insert: {
          au: string
          client_id: string
          created_at?: string
          du: string
          id?: string
        }
        Update: {
          au?: string
          client_id?: string
          created_at?: string
          du?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "absences_habituelles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "commandes_habituelles"
            referencedColumns: ["client_id"]
          },
        ]
      }
      annonces_programmees: {
        Row: {
          prevue_le: string
          programmee_le: string
          semaine: string
        }
        Insert: {
          prevue_le: string
          programmee_le?: string
          semaine: string
        }
        Update: {
          prevue_le?: string
          programmee_le?: string
          semaine?: string
        }
        Relationships: []
      }
      annonces_composition: {
        Row: {
          envoyee_le: string
          semaine: string
        }
        Insert: {
          envoyee_le?: string
          semaine: string
        }
        Update: {
          envoyee_le?: string
          semaine?: string
        }
        Relationships: []
      }
      articles: {
        Row: {
          actif: boolean
          categorie: Database["public"]["Enums"]["categorie_article"]
          created_at: string
          hors_recompenses: boolean
          id: string
          image: string | null
          mis_en_avant: boolean
          nom: string
          ordre: number
          prix_centimes: number
          tampons: number
          updated_at: string
        }
        Insert: {
          actif?: boolean
          categorie: Database["public"]["Enums"]["categorie_article"]
          created_at?: string
          hors_recompenses?: boolean
          id?: string
          image?: string | null
          mis_en_avant?: boolean
          nom: string
          ordre?: number
          prix_centimes: number
          tampons?: number
          updated_at?: string
        }
        Update: {
          actif?: boolean
          categorie?: Database["public"]["Enums"]["categorie_article"]
          created_at?: string
          hors_recompenses?: boolean
          id?: string
          image?: string | null
          mis_en_avant?: boolean
          nom?: string
          ordre?: number
          prix_centimes?: number
          tampons?: number
          updated_at?: string
        }
        Relationships: []
      }
      avis_livraison: {
        Row: {
          commande_id: string
          commentaire: string | null
          created_at: string
          note: number | null
          traite_le: string | null
          updated_at: string
        }
        Insert: {
          commande_id: string
          commentaire?: string | null
          created_at?: string
          note?: number | null
          traite_le?: string | null
          updated_at?: string
        }
        Update: {
          commande_id?: string
          commentaire?: string | null
          created_at?: string
          note?: number | null
          traite_le?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "avis_livraison_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: true
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
        ]
      }
      bons_cadeaux: {
        Row: {
          acheteur_id: string | null
          annule_le: string | null
          beneficiaire_id: string | null
          code: string
          commande_id: string | null
          created_at: string
          cree_par: string | null
          expire_le: string
          id: string
          message: string | null
          montant_centimes: number
          mouvement_id: string | null
          note_equipe: string | null
          paye_le: string | null
          pour: string | null
          utilise_le: string | null
        }
        Insert: {
          acheteur_id?: string | null
          annule_le?: string | null
          beneficiaire_id?: string | null
          code: string
          commande_id?: string | null
          created_at?: string
          cree_par?: string | null
          expire_le?: string
          id?: string
          message?: string | null
          montant_centimes: number
          mouvement_id?: string | null
          note_equipe?: string | null
          paye_le?: string | null
          pour?: string | null
          utilise_le?: string | null
        }
        Update: {
          acheteur_id?: string | null
          annule_le?: string | null
          beneficiaire_id?: string | null
          code?: string
          commande_id?: string | null
          created_at?: string
          cree_par?: string | null
          expire_le?: string
          id?: string
          message?: string | null
          montant_centimes?: number
          mouvement_id?: string | null
          note_equipe?: string | null
          paye_le?: string | null
          pour?: string | null
          utilise_le?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bons_cadeaux_acheteur_id_fkey"
            columns: ["acheteur_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bons_cadeaux_beneficiaire_id_fkey"
            columns: ["beneficiaire_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bons_cadeaux_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: false
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
        ]
      }
      cadeaux: {
        Row: {
          article_id: string
          categorie: Database["public"]["Enums"]["categorie_article"]
          libelle: string
          quantite: number
          utilisation_id: string
        }
        Insert: {
          article_id: string
          categorie: Database["public"]["Enums"]["categorie_article"]
          libelle: string
          quantite: number
          utilisation_id: string
        }
        Update: {
          article_id?: string
          categorie?: Database["public"]["Enums"]["categorie_article"]
          libelle?: string
          quantite?: number
          utilisation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cadeaux_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cadeaux_utilisation_id_fkey"
            columns: ["utilisation_id"]
            isOneToOne: false
            referencedRelation: "recompenses_utilisees"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          actif: boolean
          adresse: string
          code_insee: string | null
          code_parrainage: string | null
          code_postal: string
          consentement_sms: boolean
          consentement_sms_le: string | null
          consentement_sms_source: string | null
          commune: string
          complement_adresse: string | null
          created_at: string
          date_inscription: string
          email: string | null
          id: string
          lat: number | null
          lng: number | null
          nom: string
          non_aimes: string[]
          notes_livraison: string | null
          parrain_id: string | null
          prenom: string
          secteur_id: string
          source_position: Database["public"]["Enums"]["source_position"] | null
          telephone: string | null
          updated_at: string
        }
        Insert: {
          actif?: boolean
          adresse: string
          code_insee?: string | null
          code_parrainage?: string | null
          code_postal: string
          consentement_sms?: boolean
          consentement_sms_le?: string | null
          consentement_sms_source?: string | null
          commune: string
          complement_adresse?: string | null
          created_at?: string
          date_inscription?: string
          email?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          nom: string
          non_aimes?: string[]
          notes_livraison?: string | null
          parrain_id?: string | null
          prenom?: string
          secteur_id: string
          source_position?:
            | Database["public"]["Enums"]["source_position"]
            | null
          telephone?: string | null
          updated_at?: string
        }
        Update: {
          actif?: boolean
          adresse?: string
          code_insee?: string | null
          code_parrainage?: string | null
          code_postal?: string
          consentement_sms?: boolean
          consentement_sms_le?: string | null
          consentement_sms_source?: string | null
          commune?: string
          complement_adresse?: string | null
          created_at?: string
          date_inscription?: string
          email?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          nom?: string
          non_aimes?: string[]
          notes_livraison?: string | null
          parrain_id?: string | null
          prenom?: string
          secteur_id?: string
          source_position?:
            | Database["public"]["Enums"]["source_position"]
            | null
          telephone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["parrain_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["parrain_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["parrain_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "clients_secteur_id_fkey"
            columns: ["secteur_id"]
            isOneToOne: false
            referencedRelation: "secteurs"
            referencedColumns: ["id"]
          },
        ]
      }
      commandes: {
        Row: {
          automatique: boolean
          ordre_tournee: number | null
          payee: boolean | null
          client_id: string
          created_at: string
          date_livraison: string
          id: string
          livree_le: string | null
          mode_paiement: string | null
          montant_recu_centimes: number | null
          recu_cheque_centimes: number | null
          recu_especes_centimes: number | null
          notes: string | null
          secteur_id: string | null
          semaine: string | null
          source: Database["public"]["Enums"]["source_commande"]
          statut: Database["public"]["Enums"]["statut_commande"]
          updated_at: string
        }
        Insert: {
          automatique?: boolean
          ordre_tournee?: number | null
          payee?: boolean | null
          client_id: string
          created_at?: string
          date_livraison: string
          id?: string
          livree_le?: string | null
          mode_paiement?: string | null
          montant_recu_centimes?: number | null
          recu_cheque_centimes?: number | null
          recu_especes_centimes?: number | null
          notes?: string | null
          secteur_id?: string | null
          semaine?: string | null
          source?: Database["public"]["Enums"]["source_commande"]
          statut?: Database["public"]["Enums"]["statut_commande"]
          updated_at?: string
        }
        Update: {
          automatique?: boolean
          ordre_tournee?: number | null
          payee?: boolean | null
          client_id?: string
          created_at?: string
          date_livraison?: string
          id?: string
          livree_le?: string | null
          mode_paiement?: string | null
          montant_recu_centimes?: number | null
          recu_cheque_centimes?: number | null
          recu_especes_centimes?: number | null
          notes?: string | null
          secteur_id?: string | null
          semaine?: string | null
          source?: Database["public"]["Enums"]["source_commande"]
          statut?: Database["public"]["Enums"]["statut_commande"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commandes_secteur_id_fkey"
            columns: ["secteur_id"]
            isOneToOne: false
            referencedRelation: "secteurs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commandes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commandes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "commandes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      commandes_habituelles: {
        Row: {
          actif: boolean
          client_id: string
          created_at: string
          derniere_erreur: string | null
          derniere_semaine: string | null
          updated_at: string
        }
        Insert: {
          actif?: boolean
          client_id: string
          created_at?: string
          derniere_erreur?: string | null
          derniere_semaine?: string | null
          updated_at?: string
        }
        Update: {
          actif?: boolean
          client_id?: string
          created_at?: string
          derniere_erreur?: string | null
          derniere_semaine?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commandes_habituelles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      compositions: {
        Row: {
          article_id: string
          contenu: string
          semaine: string
          updated_at: string
        }
        Insert: {
          article_id: string
          contenu: string
          semaine: string
          updated_at?: string
        }
        Update: {
          article_id?: string
          contenu?: string
          semaine?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "compositions_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      comptes_clients: {
        Row: {
          client_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          client_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comptes_clients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: true
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comptes_clients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "comptes_clients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      inscriptions: {
        Row: {
          adresse: string
          code_insee: string | null
          code_postal: string
          commune: string
          complement_adresse: string | null
          connu_par: string | null
          created_at: string
          email: string
          lat: number | null
          lng: number | null
          nom: string
          notes_livraison: string | null
          parrain: string | null
          prenom: string
          statut: Database["public"]["Enums"]["statut_inscription"]
          telephone: string
          updated_at: string
          user_id: string
        }
        Insert: {
          adresse: string
          code_insee?: string | null
          code_postal: string
          commune: string
          complement_adresse?: string | null
          connu_par?: string | null
          created_at?: string
          email: string
          lat?: number | null
          lng?: number | null
          nom: string
          notes_livraison?: string | null
          parrain?: string | null
          prenom?: string
          statut?: Database["public"]["Enums"]["statut_inscription"]
          telephone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          adresse?: string
          code_insee?: string | null
          code_postal?: string
          commune?: string
          complement_adresse?: string | null
          connu_par?: string | null
          created_at?: string
          email?: string
          lat?: number | null
          lng?: number | null
          nom?: string
          notes_livraison?: string | null
          parrain?: string | null
          prenom?: string
          statut?: Database["public"]["Enums"]["statut_inscription"]
          telephone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      lignes_commande: {
        Row: {
          article_id: string | null
          categorie: Database["public"]["Enums"]["categorie_article"]
          commande_id: string
          id: string
          libelle: string
          prix_unitaire_centimes: number
          quantite: number
          quantite_complement: number
        }
        Insert: {
          article_id?: string | null
          categorie: Database["public"]["Enums"]["categorie_article"]
          commande_id: string
          id?: string
          libelle: string
          prix_unitaire_centimes: number
          quantite: number
          quantite_complement?: number
        }
        Update: {
          article_id?: string | null
          categorie?: Database["public"]["Enums"]["categorie_article"]
          commande_id?: string
          id?: string
          libelle?: string
          prix_unitaire_centimes?: number
          quantite?: number
          quantite_complement?: number
        }
        Relationships: [
          {
            foreignKeyName: "lignes_commande_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lignes_commande_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: false
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
        ]
      }
      lignes_habituelles: {
        Row: {
          article_id: string
          client_id: string
          quantite: number
        }
        Insert: {
          article_id: string
          client_id: string
          quantite: number
        }
        Update: {
          article_id?: string
          client_id?: string
          quantite?: number
        }
        Relationships: [
          {
            foreignKeyName: "lignes_habituelles_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lignes_habituelles_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "commandes_habituelles"
            referencedColumns: ["client_id"]
          },
        ]
      }
      messages_clients: {
        Row: {
          corps: string
          envoye_le: string
          envoye_par: string | null
          id: string
          lien: string
          telephones: number | null
          titre: string
        }
        Insert: {
          corps: string
          envoye_le?: string
          envoye_par?: string | null
          id?: string
          lien?: string
          telephones?: number | null
          titre: string
        }
        Update: {
          corps?: string
          envoye_le?: string
          envoye_par?: string | null
          id?: string
          lien?: string
          telephones?: number | null
          titre?: string
        }
        Relationships: []
      }
      mouvements_compte: {
        Row: {
          client_id: string
          commande_id: string | null
          created_at: string
          id: string
          mode_paiement: string | null
          montant_centimes: number
          motif: string
          note: string | null
          par: string | null
        }
        Insert: {
          client_id: string
          commande_id?: string | null
          created_at?: string
          id?: string
          mode_paiement?: string | null
          montant_centimes: number
          motif: string
          note?: string | null
          par?: string | null
        }
        Update: {
          client_id?: string
          commande_id?: string | null
          created_at?: string
          id?: string
          mode_paiement?: string | null
          montant_centimes?: number
          motif?: string
          note?: string | null
          par?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mouvements_compte_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: false
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mouvements_compte_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications_envoyees: {
        Row: {
          commande_id: string
          envoyee_le: string
          type: Database["public"]["Enums"]["type_notification"]
        }
        Insert: {
          commande_id: string
          envoyee_le?: string
          type: Database["public"]["Enums"]["type_notification"]
        }
        Update: {
          commande_id?: string
          envoyee_le?: string
          type?: Database["public"]["Enums"]["type_notification"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_envoyees_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: false
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
        ]
      }
      parametres_commandes: {
        Row: {
          cloture_heure: string
          cloture_jour: number
          commandes_ouvertes: boolean
          id: boolean
          lien_avis_google: string | null
          message_clients: string | null
          updated_at: string
        }
        Insert: {
          cloture_heure?: string
          cloture_jour?: number
          commandes_ouvertes?: boolean
          id?: boolean
          lien_avis_google?: string | null
          message_clients?: string | null
          updated_at?: string
        }
        Update: {
          cloture_heure?: string
          cloture_jour?: number
          commandes_ouvertes?: boolean
          id?: boolean
          lien_avis_google?: string | null
          message_clients?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      parametres_fidelite: {
        Row: {
          parrainage_cadeaux_debut: string
          filleuls_livres_seulement: boolean
          filleuls_ultra: number
          filleuls_vip: number
          id: boolean
          tampons_bienvenue: number
          tampons_parrain_par_commande: number
          tampons_parrainage: number
          updated_at: string
        }
        Insert: {
          parrainage_cadeaux_debut?: string
          filleuls_livres_seulement?: boolean
          filleuls_ultra?: number
          filleuls_vip?: number
          id?: boolean
          tampons_bienvenue?: number
          tampons_parrain_par_commande?: number
          tampons_parrainage?: number
          updated_at?: string
        }
        Update: {
          parrainage_cadeaux_debut?: string
          filleuls_livres_seulement?: boolean
          filleuls_ultra?: number
          filleuls_vip?: number
          id?: boolean
          tampons_bienvenue?: number
          tampons_parrain_par_commande?: number
          tampons_parrainage?: number
          updated_at?: string
        }
        Relationships: []
      }
      photos_livraison: {
        Row: {
          cle: string
          commande_id: string
          created_at: string
          image: string
          prise_par: string | null
          type_mime: string
        }
        Insert: {
          cle?: string
          commande_id: string
          created_at?: string
          image: string
          prise_par?: string | null
          type_mime: string
        }
        Update: {
          cle?: string
          commande_id?: string
          created_at?: string
          image?: string
          prise_par?: string | null
          type_mime?: string
        }
        Relationships: [
          {
            foreignKeyName: "photos_livraison_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: true
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
        ]
      }
      profils: {
        Row: {
          created_at: string
          id: string
          nom: string | null
          role: Database["public"]["Enums"]["role_utilisateur"]
        }
        Insert: {
          created_at?: string
          id: string
          nom?: string | null
          role: Database["public"]["Enums"]["role_utilisateur"]
        }
        Update: {
          created_at?: string
          id?: string
          nom?: string | null
          role?: Database["public"]["Enums"]["role_utilisateur"]
        }
        Relationships: []
      }
      recettes: {
        Row: {
          astuce: string | null
          etapes: string
          infos: string | null
          ingredients: string
          semaine: string
          sorte: string
          titre: string
          updated_at: string
        }
        Insert: {
          astuce?: string | null
          etapes: string
          infos?: string | null
          ingredients: string
          semaine: string
          sorte?: string
          titre: string
          updated_at?: string
        }
        Update: {
          astuce?: string | null
          etapes?: string
          infos?: string | null
          ingredients?: string
          semaine?: string
          sorte?: string
          titre?: string
          updated_at?: string
        }
        Relationships: []
      }
      rappels_envoyes: {
        Row: {
          client_id: string
          date_livraison: string
          envoye_le: string
          moment: string
        }
        Insert: {
          client_id: string
          date_livraison: string
          envoye_le?: string
          moment: string
        }
        Update: {
          client_id?: string
          date_livraison?: string
          envoye_le?: string
          moment?: string
        }
        Relationships: [
          {
            foreignKeyName: "rappels_envoyes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rappels_envoyes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "rappels_envoyes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      recompenses: {
        Row: {
          type: Database["public"]["Enums"]["type_recompense"]
          actif: boolean
          article_id: string | null
          cout_tampons: number
          created_at: string
          description: string | null
          id: string
          nb_offerts: number
          niveau: Database["public"]["Enums"]["niveau_fidelite"]
          nom: string
          ordre: number
          updated_at: string
        }
        Insert: {
          type?: Database["public"]["Enums"]["type_recompense"]
          actif?: boolean
          article_id?: string | null
          cout_tampons: number
          created_at?: string
          description?: string | null
          id?: string
          nb_offerts?: number
          niveau?: Database["public"]["Enums"]["niveau_fidelite"]
          nom: string
          ordre?: number
          updated_at?: string
        }
        Update: {
          type?: Database["public"]["Enums"]["type_recompense"]
          actif?: boolean
          article_id?: string | null
          cout_tampons?: number
          created_at?: string
          description?: string | null
          id?: string
          nb_offerts?: number
          niveau?: Database["public"]["Enums"]["niveau_fidelite"]
          nom?: string
          ordre?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recompenses_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      recompenses_utilisees: {
        Row: {
          filleul_id: string | null
          type: Database["public"]["Enums"]["type_recompense"]
          commande_id: string
          cout_tampons: number
          created_at: string
          id: string
          nom: string
          recompense_id: string | null
        }
        Insert: {
          filleul_id?: string | null
          type?: Database["public"]["Enums"]["type_recompense"]
          commande_id: string
          cout_tampons: number
          created_at?: string
          id?: string
          nom: string
          recompense_id?: string | null
        }
        Update: {
          filleul_id?: string | null
          type?: Database["public"]["Enums"]["type_recompense"]
          commande_id?: string
          cout_tampons?: number
          created_at?: string
          id?: string
          nom?: string
          recompense_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recompenses_utilisees_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: false
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recompenses_utilisees_filleul_id_fkey"
            columns: ["filleul_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recompenses_utilisees_filleul_id_fkey"
            columns: ["filleul_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "recompenses_utilisees_filleul_id_fkey"
            columns: ["filleul_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "recompenses_utilisees_recompense_id_fkey"
            columns: ["recompense_id"]
            isOneToOne: false
            referencedRelation: "recompenses"
            referencedColumns: ["id"]
          },
        ]
      }
      remplacements_proposes: {
        Row: {
          commande_id: string
          created_at: string
          id: string
          propose_article_id: string
          repondu_le: string | null
          reponse: string | null
          retire_libelle: string
        }
        Insert: {
          commande_id: string
          created_at?: string
          id?: string
          propose_article_id: string
          repondu_le?: string | null
          reponse?: string | null
          retire_libelle: string
        }
        Update: {
          commande_id?: string
          created_at?: string
          id?: string
          propose_article_id?: string
          repondu_le?: string | null
          reponse?: string | null
          retire_libelle?: string
        }
        Relationships: [
          {
            foreignKeyName: "remplacements_proposes_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: false
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remplacements_proposes_propose_article_id_fkey"
            columns: ["propose_article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      secteur_communes: {
        Row: {
          code_insee: string
          nom: string
          secteur_id: string
        }
        Insert: {
          code_insee: string
          nom: string
          secteur_id: string
        }
        Update: {
          code_insee?: string
          nom?: string
          secteur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "secteur_communes_secteur_id_fkey"
            columns: ["secteur_id"]
            isOneToOne: false
            referencedRelation: "secteurs"
            referencedColumns: ["id"]
          },
        ]
      }
      secteurs: {
        Row: {
          couleur: string
          created_at: string
          creneau: Database["public"]["Enums"]["creneau_livraison"]
          depart_adresse: string
          depart_lat: number
          depart_lng: number
          id: string
          interne: boolean
          jour: number
          nom: string
          updated_at: string
        }
        Insert: {
          couleur?: string
          created_at?: string
          creneau?: Database["public"]["Enums"]["creneau_livraison"]
          depart_adresse: string
          depart_lat: number
          depart_lng: number
          id?: string
          interne?: boolean
          jour: number
          nom: string
          updated_at?: string
        }
        Update: {
          couleur?: string
          created_at?: string
          creneau?: Database["public"]["Enums"]["creneau_livraison"]
          depart_adresse?: string
          depart_lat?: number
          depart_lng?: number
          id?: string
          interne?: boolean
          jour?: number
          nom?: string
          updated_at?: string
        }
        Relationships: []
      }
      tampons: {
        Row: {
          client_id: string
          commande_id: string | null
          created_at: string
          filleul_id: string | null
          id: string
          motif: Database["public"]["Enums"]["motif_tampon"]
          note: string | null
          quantite: number
        }
        Insert: {
          client_id: string
          commande_id?: string | null
          created_at?: string
          filleul_id?: string | null
          id?: string
          motif: Database["public"]["Enums"]["motif_tampon"]
          note?: string | null
          quantite: number
        }
        Update: {
          client_id?: string
          commande_id?: string | null
          created_at?: string
          filleul_id?: string | null
          id?: string
          motif?: Database["public"]["Enums"]["motif_tampon"]
          note?: string | null
          quantite?: number
        }
        Relationships: [
          {
            foreignKeyName: "tampons_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tampons_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "tampons_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "tampons_commande_id_fkey"
            columns: ["commande_id"]
            isOneToOne: false
            referencedRelation: "commandes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tampons_filleul_id_fkey"
            columns: ["filleul_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tampons_filleul_id_fkey"
            columns: ["filleul_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "tampons_filleul_id_fkey"
            columns: ["filleul_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      tournees_preferees: {
        Row: {
          clients: string[]
          mise_a_jour: string
          secteur_id: string
        }
        Insert: {
          clients?: string[]
          mise_a_jour?: string
          secteur_id: string
        }
        Update: {
          clients?: string[]
          mise_a_jour?: string
          secteur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournees_preferees_secteur_id_fkey"
            columns: ["secteur_id"]
            isOneToOne: true
            referencedRelation: "secteurs"
            referencedColumns: ["id"]
          },
        ]
      }
      tournees: {
        Row: {
          date_livraison: string
          demarree_le: string
          secteur_id: string
        }
        Insert: {
          date_livraison: string
          demarree_le?: string
          secteur_id: string
        }
        Update: {
          date_livraison?: string
          demarree_le?: string
          secteur_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tournees_secteur_id_fkey"
            columns: ["secteur_id"]
            isOneToOne: false
            referencedRelation: "secteurs"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      soldes_clients: {
        Row: { client_id: string | null; solde_centimes: number | null }
        Relationships: []
      }
      confitures_parrain_dues: {
        Row: {
          client_id: string | null
          filleul_id: string | null
          filleul_nom: string | null
          filleul_prenom: string | null
          premiere_commande: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
      fidelite_clients: {
        Row: {
          client_id: string | null
          commandes_non_annulees: number | null
          confitures_dues: number | null
          parrain_id: string | null
          filleuls: number | null
          filleuls_comptes: number | null
          filleuls_livres: number | null
          niveau: Database["public"]["Enums"]["niveau_fidelite"] | null
          solde: number | null
          tampons_gagnes: number | null
          tampons_utilises: number | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["parrain_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["parrain_id"]
            isOneToOne: false
            referencedRelation: "confitures_parrain_dues"
            referencedColumns: ["filleul_id"]
          },
          {
            foreignKeyName: "clients_parrain_id_fkey"
            columns: ["parrain_id"]
            isOneToOne: false
            referencedRelation: "fidelite_clients"
            referencedColumns: ["client_id"]
          },
        ]
      }
    }
    Functions: {
      annonces_a_envoyer: {
        Args: { p_jeton: string }
        Returns: {
          auth: string
          cloture_heure: string
          cloture_jour: number
          contenu: string
          endpoint: string
          p256dh: string
          semaine: string
        }[]
      }
      alertes_a_envoyer: {
        Args: { p_jeton: string }
        Returns: {
          alerte_id: string
          auth: string
          corps: string
          endpoint: string
          p256dh: string
          titre: string
          url: string
        }[]
      }
      arreter_commande_habituelle: {
        Args: { p_client_id?: string }
        Returns: undefined
      }
      changer_bon_cadeau: {
        Args: { p_action: string; p_id: string }
        Returns: undefined
      }
      creer_bon_cadeau_equipe: {
        Args: { p_montant_centimes: number; p_note?: string; p_pour?: string }
        Returns: string
      }
      emails_a_envoyer: {
        Args: { p_jeton: string }
        Returns: {
          destinataire: string
          id: number
          sujet: string
          texte: string
        }[]
      }
      email_envoye: {
        Args: { p_erreur?: string; p_id: number; p_jeton: string }
        Returns: undefined
      }
      abonnements_clients_actifs: {
        Args: never
        Returns: { auth: string; client_id: string; endpoint: string; p256dh: string }[]
      }
      abonnements_du_client: {
        Args: { p_client_id: string }
        Returns: { auth: string; endpoint: string; p256dh: string }[]
      }
      annuler_ma_commande: { Args: { p_commande_id: string }; Returns: undefined }
      cle_publique_push: { Args: never; Returns: string }
      cles_push: { Args: never; Returns: Json }
      cles_push_robot: { Args: { p_jeton: string }; Returns: Json }
      changer_statut_commande: {
        Args: {
          p_commande_id: string
          p_statut: Database["public"]["Enums"]["statut_commande"]
        }
        Returns: undefined
      }
      demander_alerte_equipe: {
        Args: { p_ref: string; p_type: string }
        Returns: undefined
      }
      donner_mon_avis: {
        Args: { p_commande_id: string; p_commentaire: string; p_note: number }
        Returns: undefined
      }
      demarrer_tournee: { Args: { p_date: string; p_secteur_id: string }; Returns: Json }
      enregistrer_abonnement_push: {
        Args: { p_appareil?: string; p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      enregistrer_cles_push: { Args: { p_privee: string; p_publique: string }; Returns: undefined }
      enregistrer_ordre_tournee: {
        Args: { p_commandes: string[] }
        Returns: undefined
      }
      enregistrer_photo_livraison: {
        Args: { p_commande_id: string; p_image_base64: string; p_type: string }
        Returns: string
      }
      envoyer_inscription: {
        Args: {
          p_adresse: string
          p_code_insee: string
          p_code_postal: string
          p_commune: string
          p_complement_adresse: string
          p_lat: number
          p_lng: number
          p_nom: string
          p_notes_livraison: string
          p_parrain: string
          p_prenom: string
          p_telephone: string
        }
        Returns: undefined
      }
      lire_photo_livraison: {
        Args: { p_cle: string; p_commande_id: string }
        Returns: {
          image_base64: string
          type_mime: string
        }[]
      }
      ma_fidelite: { Args: never; Returns: Json }
      ma_situation: { Args: never; Returns: Json }
      marquer_livraison: {
        Args: {
          p_commande_id: string
          p_livree: boolean
          p_livree_le?: string
          p_mode_paiement?: string
          p_montant_recu_centimes?: number
          p_payee?: boolean
        }
        Returns: undefined
      }
      fidelite_publique: { Args: never; Returns: Json }
      changer_mes_non_aimes: {
        Args: { p_liste: string[] }
        Returns: string[]
      }
      noter_absence_habituelle: {
        Args: { p_au: string; p_client_id?: string; p_du: string }
        Returns: Json
      }
      noter_consentement_sms: {
        Args: { p_accord: boolean; p_source?: string }
        Returns: undefined
      }
      marquer_livraison_paiements: {
        Args: {
          p_cheque_centimes?: number
          p_commande_id: string
          p_especes_centimes?: number
          p_livree: boolean
          p_livree_le?: string
          p_payee?: boolean
        }
        Returns: undefined
      }
      modifier_complement: {
        Args: { p_article_id: string; p_commande_id: string; p_ecart: number }
        Returns: number
      }
      modifier_supplement_panier: {
        Args: { p_commande_id: string; p_ecart: number; p_prix_centimes: number }
        Returns: number
      }
      modifier_mes_coordonnees: {
        Args: { p_notes_livraison: string; p_telephone: string }
        Returns: undefined
      }
      noter_url_site: { Args: { p_url: string }; Returns: undefined }
      offrir_bon_cadeau: {
        Args: { p_message?: string; p_montant_centimes: number; p_pour: string }
        Returns: Json
      }
      paniers_publics: { Args: never; Returns: Json }
      passer_commande: {
        Args: {
          p_lignes: Json
          p_notes?: string
          p_nouvelles_recompenses?: Json
          p_recompenses_gardees?: string[]
        }
        Returns: Json
      }
      preciser_connu_par: { Args: { p_texte: string }; Returns: undefined }
      rappels_a_envoyer: {
        Args: { p_jeton: string; p_moment: string }
        Returns: {
          auth: string
          client_id: string
          cloture: string
          date_livraison: string
          endpoint: string
          p256dh: string
          prenom: string
        }[]
      }
      rappels_habituels_a_envoyer: {
        Args: { p_jeton: string }
        Returns: {
          auth: string
          client_id: string
          cloture: string
          date_livraison: string
          endpoint: string
          p256dh: string
          prenom: string
        }[]
      }
      repondre_remplacement: {
        Args: { p_accepte: boolean; p_id: string }
        Returns: undefined
      }
      reserver_annonce: { Args: { p_semaine: string }; Returns: boolean }
      reserver_notifications: {
        Args: { p_commandes: string[]; p_type: Database["public"]["Enums"]["type_notification"] }
        Returns: string[]
      }
      semaine_habituelle_suivante: { Args: never; Returns: string }
      supprimer_abonnement_push: { Args: { p_endpoint: string }; Returns: undefined }
      supprimer_abonnement_robot: { Args: { p_endpoint: string; p_jeton: string }; Returns: undefined }
      supprimer_absence_habituelle: {
        Args: { p_absence_id: string }
        Returns: undefined
      }
      supprimer_mon_compte: { Args: never; Returns: undefined }
      traiter_avis: { Args: { p_commande_id: string; p_traite: boolean }; Returns: undefined }
      utiliser_bon_cadeau: {
        Args: { p_client_id?: string; p_code: string }
        Returns: Json
      }
      verifier_code_parrainage: { Args: { p_code: string }; Returns: boolean }
      valider_inscription: {
        Args: {
          p_client_id?: string
          p_parrain_id?: string
          p_secteur_id?: string
          p_user_id: string
        }
        Returns: string
      }
      enregistrer_commande_habituelle: {
        Args: { p_client_id?: string; p_lignes: Json }
        Returns: undefined
      }
      enregistrer_commande: {
        Args: {
          p_client_id: string
          p_commande_id?: string
          p_date_livraison: string
          p_lignes: Json
          p_libres?: Json
          p_notes?: string
          p_recompenses?: Json
        }
        Returns: string
      }
    }
    Enums: {
      categorie_article: "panier" | "supplement"
      creneau_livraison: "matin" | "apres_midi" | "journee"
      motif_tampon:
        | "bienvenue"
        | "parrainage"
        | "commande"
        | "commande_filleul"
        | "ajustement"
      niveau_fidelite: "standard" | "vip" | "ultra"
      role_utilisateur: "admin" | "livreur"
      source_commande: "equipe" | "client"
      source_position: "adresse" | "manuelle"
      statut_commande: "a_livrer" | "livree" | "annulee"
      statut_inscription: "en_attente" | "refusee"
      type_notification: "depart" | "prochain" | "merci"
      type_recompense: "tampons" | "bienvenue_filleul" | "cadeau_parrain"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      categorie_article: ["panier", "supplement"],
      creneau_livraison: ["matin", "apres_midi", "journee"],
      motif_tampon: [
        "bienvenue",
        "parrainage",
        "commande",
        "commande_filleul",
        "ajustement",
      ],
      niveau_fidelite: ["standard", "vip", "ultra"],
      role_utilisateur: ["admin", "livreur"],
      source_commande: ["equipe", "client"],
      source_position: ["adresse", "manuelle"],
      statut_commande: ["a_livrer", "livree", "annulee"],
      statut_inscription: ["en_attente", "refusee"],
      type_notification: ["depart", "prochain", "merci"],
      type_recompense: ["tampons", "bienvenue_filleul", "cadeau_parrain"],
    },
  },
} as const
