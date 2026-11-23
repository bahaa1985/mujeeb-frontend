import React , {useState, useEffect, useCallback} from 'react';
import { PharmacyContext } from './PharamcyContext';
import type { Pharmacy } from '../types/pharmacy';
import type { Subscription } from '../types/subscription';
import { pharmacyAPI } from '../api/pharmacyAPI';
import { subscriptionAPI } from '../api/subscriptionAPI';
import { useAuth } from './AuthContext';

export const PharmacyProvider: React.FC<{ children: React.ReactNode }> = ({
    children,
}) => {
    const [pharmacy, setPharmacy] = useState<Pharmacy | null>(null);
    const [plan, setPlan] = useState<Subscription | null>(null);
    const user = useAuth().user
    const pharmacyId = user?.pharmacy_id;

    const refreshPlan = useCallback(async () => {
        if (!pharmacyId) {
            setPlan(null);
            return;
        }

        try {
            const subscriptionData = await subscriptionAPI.getPharmacySubscription(pharmacyId);
            setPlan(subscriptionData ?? null);
        } catch (error) {
            console.error("Error fetching pharmacy subscription:", error);
        }
    }, [pharmacyId]);

    useEffect(() => {
        let isCurrent = true;
        const fetchPharmacy = async () => {
            if (!pharmacyId) {
                setPharmacy(null);
                setPlan(null);
                return;
            }

            try {
                const pharmacyData = await pharmacyAPI.getPharmacyById(pharmacyId);
                if (isCurrent) setPharmacy(pharmacyData ?? null);
                await refreshPlan();
            } catch (error) {
                console.error("Error fetching pharmacy data:", error);
            }
        };

        void fetchPharmacy();
        const refreshInterval = window.setInterval(() => {
            void refreshPlan();
        }, 60_000);

        return () => {
            isCurrent = false;
            window.clearInterval(refreshInterval);
        };
    }, [pharmacyId, refreshPlan]);

    return (
        <PharmacyContext.Provider value={{ pharmacy, setPharmacy, plan, setPlan, refreshPlan }}>
            {children}
        </PharmacyContext.Provider>
    );
}

