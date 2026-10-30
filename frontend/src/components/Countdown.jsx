import { useState, useEffect } from 'react';
import { intervalToDuration } from 'date-fns';

const pad = (n) => String(n || 0).padStart(2, '0');

const Countdown = ({ endTime, onExpire }) => {
    const [remaining, setRemaining] = useState(() => new Date(endTime).getTime() - Date.now());

    useEffect(() => {
        const target = new Date(endTime).getTime();
        const tick = () => {
            const diff = target - Date.now();
            setRemaining(diff);
            if (diff <= 0 && onExpire) onExpire();
        };
        tick();
        const timer = setInterval(tick, 1000);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [endTime]);

    if (remaining <= 0) return <span className="font-bold">Ended</span>;

    const duration = intervalToDuration({ start: 0, end: remaining });
    const { days, hours, minutes, seconds } = duration;

    return (
        <span className="font-bold tabular-nums">
            {days > 0 && `${days}d `}
            {pad(hours)}:{pad(minutes)}:{pad(seconds)}
        </span>
    );
};

export default Countdown;
