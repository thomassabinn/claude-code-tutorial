"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Eye, EyeOff, Check, Mail, ArrowLeft } from "lucide-react";


interface PupilProps {
  size?: number;
  maxDistance?: number;
  pupilColor?: string;
  forceLookX?: number;
  forceLookY?: number;
}

const Pupil = ({
  size = 12,
  maxDistance = 5,
  pupilColor = "black",
  forceLookX,
  forceLookY
}: PupilProps) => {
  const [mouseX, setMouseX] = useState<number>(0);
  const [mouseY, setMouseY] = useState<number>(0);
  const pupilRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMouseX(e.clientX);
      setMouseY(e.clientY);
    };

    window.addEventListener("mousemove", handleMouseMove);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  const calculatePupilPosition = () => {
    if (!pupilRef.current) return { x: 0, y: 0 };

    if (forceLookX !== undefined && forceLookY !== undefined) {
      return { x: forceLookX, y: forceLookY };
    }

    const pupil = pupilRef.current.getBoundingClientRect();
    const pupilCenterX = pupil.left + pupil.width / 2;
    const pupilCenterY = pupil.top + pupil.height / 2;

    const deltaX = mouseX - pupilCenterX;
    const deltaY = mouseY - pupilCenterY;
    const distance = Math.min(Math.sqrt(deltaX ** 2 + deltaY ** 2), maxDistance);

    const angle = Math.atan2(deltaY, deltaX);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;

    return { x, y };
  };

  const pupilPosition = calculatePupilPosition();

  return (
    <div
      ref={pupilRef}
      className="rounded-full"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: pupilColor,
        transform: `translate(${pupilPosition.x}px, ${pupilPosition.y}px)`,
        transition: 'transform 0.1s ease-out',
      }}
    />
  );
};


interface EyeBallProps {
  size?: number;
  pupilSize?: number;
  maxDistance?: number;
  eyeColor?: string;
  pupilColor?: string;
  isBlinking?: boolean;
  forceLookX?: number;
  forceLookY?: number;
}

const EyeBall = ({
  size = 48,
  pupilSize = 16,
  maxDistance = 10,
  eyeColor = "white",
  pupilColor = "black",
  isBlinking = false,
  forceLookX,
  forceLookY
}: EyeBallProps) => {
  const [mouseX, setMouseX] = useState<number>(0);
  const [mouseY, setMouseY] = useState<number>(0);
  const eyeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMouseX(e.clientX);
      setMouseY(e.clientY);
    };

    window.addEventListener("mousemove", handleMouseMove);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  const calculatePupilPosition = () => {
    if (!eyeRef.current) return { x: 0, y: 0 };

    if (forceLookX !== undefined && forceLookY !== undefined) {
      return { x: forceLookX, y: forceLookY };
    }

    const eye = eyeRef.current.getBoundingClientRect();
    const eyeCenterX = eye.left + eye.width / 2;
    const eyeCenterY = eye.top + eye.height / 2;

    const deltaX = mouseX - eyeCenterX;
    const deltaY = mouseY - eyeCenterY;
    const distance = Math.min(Math.sqrt(deltaX ** 2 + deltaY ** 2), maxDistance);

    const angle = Math.atan2(deltaY, deltaX);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;

    return { x, y };
  };

  const pupilPosition = calculatePupilPosition();

  return (
    <div
      ref={eyeRef}
      className="rounded-full flex items-center justify-center transition-all duration-150"
      style={{
        width: `${size}px`,
        height: isBlinking ? '2px' : `${size}px`,
        backgroundColor: eyeColor,
        overflow: 'hidden',
      }}
    >
      {!isBlinking && (
        <div
          className="rounded-full"
          style={{
            width: `${pupilSize}px`,
            height: `${pupilSize}px`,
            backgroundColor: pupilColor,
            transform: `translate(${pupilPosition.x}px, ${pupilPosition.y}px)`,
            transition: 'transform 0.1s ease-out',
          }}
        />
      )}
    </div>
  );
};


type AuthMode = 'login' | 'register' | 'forgot-password' | 'register-success' | 'forgot-success';

interface AnimatedLoginPageProps {
  onSubmit: (email: string, password: string) => Promise<void>;
  error?: string | null;
  isLoading?: boolean;
  onRegister?: (fullName: string, email: string, password: string) => Promise<void>;
  registerError?: string | null;
  isRegistering?: boolean;
  onForgotPassword?: (email: string) => Promise<void>;
  forgotError?: string | null;
  isSendingReset?: boolean;
}

function AnimatedLoginPage({ onSubmit, error, isLoading, onRegister, registerError, isRegistering, onForgotPassword, forgotError, isSendingReset }: AnimatedLoginPageProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  // Login form
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Register form
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regLocalError, setRegLocalError] = useState("");
  // Forgot password form
  const [forgotEmail, setForgotEmail] = useState("");
  // Success screens
  const [successEmail, setSuccessEmail] = useState("");
  const [mouseX, setMouseX] = useState<number>(0);
  const [mouseY, setMouseY] = useState<number>(0);
  const [isPurpleBlinking, setIsPurpleBlinking] = useState(false);
  const [isBlackBlinking, setIsBlackBlinking] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isLookingAtEachOther, setIsLookingAtEachOther] = useState(false);
  const [isPurplePeeking, setIsPurplePeeking] = useState(false);
  const purpleRef = useRef<HTMLDivElement>(null);
  const blackRef = useRef<HTMLDivElement>(null);
  const yellowRef = useRef<HTMLDivElement>(null);
  const orangeRef = useRef<HTMLDivElement>(null);

  // Active password drives character animations regardless of mode
  const activePassword = mode === 'register' ? regPassword : password;
  const activeShowPassword = mode === 'register' ? showRegPassword : showPassword;

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMouseX(e.clientX);
      setMouseY(e.clientY);
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  useEffect(() => {
    const getRandomBlinkInterval = () => Math.random() * 4000 + 3000;

    const scheduleBlink = () => {
      const blinkTimeout = setTimeout(() => {
        setIsPurpleBlinking(true);
        setTimeout(() => {
          setIsPurpleBlinking(false);
          scheduleBlink();
        }, 150);
      }, getRandomBlinkInterval());

      return blinkTimeout;
    };

    const timeout = scheduleBlink();
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    const getRandomBlinkInterval = () => Math.random() * 4000 + 3000;

    const scheduleBlink = () => {
      const blinkTimeout = setTimeout(() => {
        setIsBlackBlinking(true);
        setTimeout(() => {
          setIsBlackBlinking(false);
          scheduleBlink();
        }, 150);
      }, getRandomBlinkInterval());

      return blinkTimeout;
    };

    const timeout = scheduleBlink();
    return () => clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (isTyping) {
      setIsLookingAtEachOther(true);
      const timer = setTimeout(() => {
        setIsLookingAtEachOther(false);
      }, 800);
      return () => clearTimeout(timer);
    } else {
      setIsLookingAtEachOther(false);
    }
  }, [isTyping]);

  useEffect(() => {
    if (activePassword.length > 0 && activeShowPassword) {
      const schedulePeek = () => {
        const peekInterval = setTimeout(() => {
          setIsPurplePeeking(true);
          setTimeout(() => {
            setIsPurplePeeking(false);
          }, 800);
        }, Math.random() * 3000 + 2000);
        return peekInterval;
      };

      const firstPeek = schedulePeek();
      return () => clearTimeout(firstPeek);
    } else {
      setIsPurplePeeking(false);
    }
  }, [password, showPassword, isPurplePeeking]);

  const calculatePosition = (ref: React.RefObject<HTMLDivElement | null>) => {
    if (!ref.current) return { faceX: 0, faceY: 0, bodySkew: 0 };

    const rect = ref.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 3;

    const deltaX = mouseX - centerX;
    const deltaY = mouseY - centerY;

    const faceX = Math.max(-15, Math.min(15, deltaX / 20));
    const faceY = Math.max(-10, Math.min(10, deltaY / 30));
    const bodySkew = Math.max(-6, Math.min(6, -deltaX / 120));

    return { faceX, faceY, bodySkew };
  };

  const purplePos = calculatePosition(purpleRef);
  const blackPos = calculatePosition(blackRef);
  const yellowPos = calculatePosition(yellowRef);
  const orangePos = calculatePosition(orangeRef);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(email, password);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegLocalError("");
    if (regPassword !== regConfirmPassword) {
      setRegLocalError("As senhas não coincidem");
      return;
    }
    if (regPassword.length < 6) {
      setRegLocalError("A senha deve ter pelo menos 6 caracteres");
      return;
    }
    try {
      await onRegister?.(regFullName, regEmail, regPassword);
      setSuccessEmail(regEmail);
      setMode('register-success');
    } catch {
      // Error displayed via registerError prop
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onForgotPassword?.(forgotEmail);
      setSuccessEmail(forgotEmail);
      setMode('forgot-success');
    } catch {
      // Error displayed via forgotError prop
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left Content Section */}
      <div className="relative hidden lg:flex flex-col justify-between p-8" style={{ backgroundColor: '#E8E8E8', color: '#1a1a1a' }}>
        <div className="relative z-20">
          <img src="/logo-assesi.png" alt="Assesi" className="h-[72px]" />
        </div>

        <div className="relative z-20 flex items-end justify-center h-[500px]">
          {/* Cartoon Characters */}
          <div className="relative" style={{ width: '550px', height: '400px' }}>
            {/* Purple tall rectangle character - Back layer */}
            <div
              ref={purpleRef}
              className="absolute bottom-0 transition-all duration-700 ease-in-out"
              style={{
                left: '70px',
                width: '180px',
                height: (isTyping || (activePassword.length > 0 && !activeShowPassword)) ? '440px' : '400px',
                backgroundColor: '#1C62B8',
                borderRadius: '10px 10px 0 0',
                zIndex: 1,
                transform: (activePassword.length > 0 && activeShowPassword)
                  ? `skewX(0deg)`
                  : (isTyping || (activePassword.length > 0 && !activeShowPassword))
                    ? `skewX(${(purplePos.bodySkew || 0) - 12}deg) translateX(40px)`
                    : `skewX(${purplePos.bodySkew || 0}deg)`,
                transformOrigin: 'bottom center',
              }}
            >
              <div
                className="absolute flex gap-8 transition-all duration-700 ease-in-out"
                style={{
                  left: (activePassword.length > 0 && activeShowPassword) ? `${20}px` : isLookingAtEachOther ? `${55}px` : `${45 + purplePos.faceX}px`,
                  top: (activePassword.length > 0 && activeShowPassword) ? `${35}px` : isLookingAtEachOther ? `${65}px` : `${40 + purplePos.faceY}px`,
                }}
              >
                <EyeBall
                  size={18}
                  pupilSize={7}
                  maxDistance={5}
                  eyeColor="white"
                  pupilColor="#2D2D2D"
                  isBlinking={isPurpleBlinking}
                  forceLookX={(activePassword.length > 0 && activeShowPassword) ? (isPurplePeeking ? 4 : -4) : isLookingAtEachOther ? 3 : undefined}
                  forceLookY={(activePassword.length > 0 && activeShowPassword) ? (isPurplePeeking ? 5 : -4) : isLookingAtEachOther ? 4 : undefined}
                />
                <EyeBall
                  size={18}
                  pupilSize={7}
                  maxDistance={5}
                  eyeColor="white"
                  pupilColor="#2D2D2D"
                  isBlinking={isPurpleBlinking}
                  forceLookX={(activePassword.length > 0 && activeShowPassword) ? (isPurplePeeking ? 4 : -4) : isLookingAtEachOther ? 3 : undefined}
                  forceLookY={(activePassword.length > 0 && activeShowPassword) ? (isPurplePeeking ? 5 : -4) : isLookingAtEachOther ? 4 : undefined}
                />
              </div>
            </div>

            {/* Black tall rectangle character - Middle layer */}
            <div
              ref={blackRef}
              className="absolute bottom-0 transition-all duration-700 ease-in-out"
              style={{
                left: '240px',
                width: '120px',
                height: '310px',
                backgroundColor: '#2D2D2D',
                borderRadius: '8px 8px 0 0',
                zIndex: 2,
                transform: (activePassword.length > 0 && activeShowPassword)
                  ? `skewX(0deg)`
                  : isLookingAtEachOther
                    ? `skewX(${(blackPos.bodySkew || 0) * 1.5 + 10}deg) translateX(20px)`
                    : (isTyping || (activePassword.length > 0 && !activeShowPassword))
                      ? `skewX(${(blackPos.bodySkew || 0) * 1.5}deg)`
                      : `skewX(${blackPos.bodySkew || 0}deg)`,
                transformOrigin: 'bottom center',
              }}
            >
              <div
                className="absolute flex gap-6 transition-all duration-700 ease-in-out"
                style={{
                  left: (activePassword.length > 0 && activeShowPassword) ? `${10}px` : isLookingAtEachOther ? `${32}px` : `${26 + blackPos.faceX}px`,
                  top: (activePassword.length > 0 && activeShowPassword) ? `${28}px` : isLookingAtEachOther ? `${12}px` : `${32 + blackPos.faceY}px`,
                }}
              >
                <EyeBall
                  size={16}
                  pupilSize={6}
                  maxDistance={4}
                  eyeColor="white"
                  pupilColor="#2D2D2D"
                  isBlinking={isBlackBlinking}
                  forceLookX={(activePassword.length > 0 && activeShowPassword) ? -4 : isLookingAtEachOther ? 0 : undefined}
                  forceLookY={(activePassword.length > 0 && activeShowPassword) ? -4 : isLookingAtEachOther ? -4 : undefined}
                />
                <EyeBall
                  size={16}
                  pupilSize={6}
                  maxDistance={4}
                  eyeColor="white"
                  pupilColor="#2D2D2D"
                  isBlinking={isBlackBlinking}
                  forceLookX={(activePassword.length > 0 && activeShowPassword) ? -4 : isLookingAtEachOther ? 0 : undefined}
                  forceLookY={(activePassword.length > 0 && activeShowPassword) ? -4 : isLookingAtEachOther ? -4 : undefined}
                />
              </div>
            </div>

            {/* Orange semi-circle character - Front left */}
            <div
              ref={orangeRef}
              className="absolute bottom-0 transition-all duration-700 ease-in-out"
              style={{
                left: '0px',
                width: '240px',
                height: '200px',
                zIndex: 3,
                backgroundColor: '#D03128',
                borderRadius: '120px 120px 0 0',
                transform: (activePassword.length > 0 && activeShowPassword) ? `skewX(0deg)` : `skewX(${orangePos.bodySkew || 0}deg)`,
                transformOrigin: 'bottom center',
              }}
            >
              <div
                className="absolute flex gap-8 transition-all duration-200 ease-out"
                style={{
                  left: (activePassword.length > 0 && activeShowPassword) ? `${50}px` : `${82 + (orangePos.faceX || 0)}px`,
                  top: (activePassword.length > 0 && activeShowPassword) ? `${85}px` : `${90 + (orangePos.faceY || 0)}px`,
                }}
              >
                <Pupil size={12} maxDistance={5} pupilColor="#2D2D2D" forceLookX={(activePassword.length > 0 && activeShowPassword) ? -5 : undefined} forceLookY={(activePassword.length > 0 && activeShowPassword) ? -4 : undefined} />
                <Pupil size={12} maxDistance={5} pupilColor="#2D2D2D" forceLookX={(activePassword.length > 0 && activeShowPassword) ? -5 : undefined} forceLookY={(activePassword.length > 0 && activeShowPassword) ? -4 : undefined} />
              </div>
            </div>

            {/* Yellow tall rectangle character - Front right */}
            <div
              ref={yellowRef}
              className="absolute bottom-0 transition-all duration-700 ease-in-out"
              style={{
                left: '310px',
                width: '140px',
                height: '230px',
                backgroundColor: '#E8C129',
                borderRadius: '70px 70px 0 0',
                zIndex: 4,
                transform: (activePassword.length > 0 && activeShowPassword) ? `skewX(0deg)` : `skewX(${yellowPos.bodySkew || 0}deg)`,
                transformOrigin: 'bottom center',
              }}
            >
              <div
                className="absolute flex gap-6 transition-all duration-200 ease-out"
                style={{
                  left: (activePassword.length > 0 && activeShowPassword) ? `${20}px` : `${52 + (yellowPos.faceX || 0)}px`,
                  top: (activePassword.length > 0 && activeShowPassword) ? `${35}px` : `${40 + (yellowPos.faceY || 0)}px`,
                }}
              >
                <Pupil size={12} maxDistance={5} pupilColor="#2D2D2D" forceLookX={(activePassword.length > 0 && activeShowPassword) ? -5 : undefined} forceLookY={(activePassword.length > 0 && activeShowPassword) ? -4 : undefined} />
                <Pupil size={12} maxDistance={5} pupilColor="#2D2D2D" forceLookX={(activePassword.length > 0 && activeShowPassword) ? -5 : undefined} forceLookY={(activePassword.length > 0 && activeShowPassword) ? -4 : undefined} />
              </div>
              <div
                className="absolute w-20 h-[4px] bg-[#2D2D2D] rounded-full transition-all duration-200 ease-out"
                style={{
                  left: (activePassword.length > 0 && activeShowPassword) ? `${10}px` : `${40 + (yellowPos.faceX || 0)}px`,
                  top: (activePassword.length > 0 && activeShowPassword) ? `${88}px` : `${88 + (yellowPos.faceY || 0)}px`,
                }}
              />
            </div>
          </div>
        </div>

        <div className="relative z-20 flex items-center gap-8 text-sm" style={{ color: 'rgba(0,0,0,0.45)' }}>
          <a href="#" className="hover:text-black transition-colors">
            Política de Privacidade
          </a>
          <a href="#" className="hover:text-black transition-colors">
            Termos de Uso
          </a>
          <a href="#" className="hover:text-black transition-colors">
            Contato
          </a>
        </div>
      </div>

      {/* Right Section */}
      <div className="relative flex items-center justify-center p-8 overflow-hidden" style={{ backgroundColor: '#1e1d1c', ['--background' as string]: '#2c2b2a' }}>
        {/* Geometric confetti shapes */}
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          {/* Large blue rectangle - top left */}
          <div className="absolute" style={{ top: '-40px', left: '-30px', width: '180px', height: '280px', backgroundColor: '#1B5FAD', transform: 'rotate(-15deg)', opacity: 0.9 }} />
          {/* Red parallelogram - top right area */}
          <div className="absolute" style={{ top: '60px', right: '-50px', width: '200px', height: '320px', backgroundColor: '#C62828', transform: 'rotate(20deg) skewX(-8deg)', opacity: 0.85 }} />
          {/* Dark green square - bottom right */}
          <div className="absolute" style={{ bottom: '40px', right: '60px', width: '90px', height: '90px', backgroundColor: '#1B8A4A', transform: 'rotate(5deg)', opacity: 0.9 }} />
          {/* Gold/yellow shape - top right corner */}
          <div className="absolute" style={{ top: '-20px', right: '80px', width: '120px', height: '160px', backgroundColor: '#C49A2B', transform: 'rotate(25deg)', borderRadius: '0 60px 0 0', opacity: 0.85 }} />
          {/* Small red square - center left */}
          <div className="absolute" style={{ top: '45%', left: '30px', width: '28px', height: '28px', backgroundColor: '#D32F2F', transform: 'rotate(12deg)', opacity: 0.8 }} />
          {/* Small blue square - top center */}
          <div className="absolute" style={{ top: '25%', right: '35%', width: '22px', height: '22px', backgroundColor: '#2979CC', transform: 'rotate(-20deg)', opacity: 0.7 }} />
          {/* Gray line/rectangle - left side */}
          <div className="absolute" style={{ top: '30%', left: '-10px', width: '120px', height: '4px', backgroundColor: '#555555', transform: 'rotate(-30deg)', opacity: 0.5 }} />
          {/* Gray line - bottom left */}
          <div className="absolute" style={{ bottom: '25%', left: '20px', width: '80px', height: '3px', backgroundColor: '#444444', transform: 'rotate(45deg)', opacity: 0.4 }} />
          {/* Small green square - bottom center-left */}
          <div className="absolute" style={{ bottom: '15%', left: '35%', width: '18px', height: '18px', backgroundColor: '#2E7D32', transform: 'rotate(30deg)', opacity: 0.7 }} />
          {/* Large dark red shape - bottom left */}
          <div className="absolute" style={{ bottom: '-60px', left: '-40px', width: '220px', height: '180px', backgroundColor: '#8B1A1A', transform: 'rotate(10deg) skewX(5deg)', opacity: 0.6 }} />
          {/* Yellow small dot - mid right */}
          <div className="absolute" style={{ top: '55%', right: '15%', width: '14px', height: '14px', backgroundColor: '#D4A828', transform: 'rotate(45deg)', opacity: 0.6 }} />
        </div>
        <div className="relative z-10 w-full max-w-[420px]">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center justify-center mb-12">
            <img src="/logo-assesi.png" alt="Assesi" className="h-10 brightness-0 invert" />
          </div>

          {/* === LOGIN MODE === */}
          {mode === 'login' && (
            <>
              <div className="text-center mb-10">
                <h1 className="text-3xl font-bold tracking-tight mb-2">Bem-vindo de volta!</h1>
                <p className="text-muted-foreground text-sm">Insira seus dados para continuar</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-medium">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu@email.com"
                    value={email}
                    autoComplete="email"
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={() => setIsTyping(true)}
                    onBlur={() => setIsTyping(false)}
                    required
                    className="h-12 bg-background border-border/60 focus:border-primary"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm font-medium">Senha</Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      className="h-12 pr-10 bg-background border-border/60 focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Checkbox id="remember" />
                    <Label htmlFor="remember" className="text-sm font-normal cursor-pointer">
                      Lembrar por 30 dias
                    </Label>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMode('forgot-password')}
                    className="text-sm hover:underline font-medium"
                    style={{ color: '#A0A0A0' }}
                  >
                    Esqueceu a senha?
                  </button>
                </div>

                {error && (
                  <div className="p-3 text-sm text-red-400 bg-red-950/20 border border-red-900/30 rounded-lg">
                    {error}
                  </div>
                )}

                <Button type="submit" className="w-full h-12 text-base font-medium" size="lg" disabled={isLoading}>
                  {isLoading ? "Entrando..." : "Entrar"}
                </Button>
              </form>

              <div className="text-center text-sm text-muted-foreground mt-8">
                Não tem uma conta?{" "}
                <button type="button" onClick={() => setMode('register')} className="text-foreground font-medium hover:underline">
                  Cadastre-se
                </button>
              </div>
            </>
          )}

          {/* === REGISTER MODE === */}
          {mode === 'register' && (
            <>
              <div className="text-center mb-10">
                <h1 className="text-3xl font-bold tracking-tight mb-2">Criar conta</h1>
                <p className="text-muted-foreground text-sm">Cadastre-se para acessar a plataforma</p>
              </div>

              <form onSubmit={handleRegisterSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="reg-name" className="text-sm font-medium">Nome completo</Label>
                  <Input
                    id="reg-name"
                    type="text"
                    placeholder="Seu nome completo"
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    onFocus={() => setIsTyping(true)}
                    onBlur={() => setIsTyping(false)}
                    required
                    autoComplete="name"
                    className="h-12 bg-background border-border/60 focus:border-primary"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-email" className="text-sm font-medium">E-mail</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    onFocus={() => setIsTyping(true)}
                    onBlur={() => setIsTyping(false)}
                    required
                    autoComplete="email"
                    className="h-12 bg-background border-border/60 focus:border-primary"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-password" className="text-sm font-medium">Senha</Label>
                  <div className="relative">
                    <Input
                      id="reg-password"
                      type={showRegPassword ? "text" : "password"}
                      placeholder="Mínimo 6 caracteres"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                      autoComplete="new-password"
                      className="h-12 pr-10 bg-background border-border/60 focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showRegPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reg-confirm" className="text-sm font-medium">Confirmar senha</Label>
                  <Input
                    id="reg-confirm"
                    type="password"
                    placeholder="Repita a senha"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    required
                    autoComplete="new-password"
                    className="h-12 bg-background border-border/60 focus:border-primary"
                  />
                </div>

                {(regLocalError || registerError) && (
                  <div className="p-3 text-sm text-red-400 bg-red-950/20 border border-red-900/30 rounded-lg">
                    {regLocalError || registerError}
                  </div>
                )}

                <Button type="submit" className="w-full h-12 text-base font-medium" size="lg" disabled={isRegistering}>
                  {isRegistering ? "Criando conta..." : "Criar conta"}
                </Button>
              </form>

              <div className="text-center text-sm text-muted-foreground mt-8">
                Já tem uma conta?{" "}
                <button type="button" onClick={() => { setRegLocalError(""); setMode('login'); }} className="text-foreground font-medium hover:underline">
                  Fazer login
                </button>
              </div>
            </>
          )}

          {/* === FORGOT PASSWORD MODE === */}
          {mode === 'forgot-password' && (
            <>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-8"
              >
                <ArrowLeft className="size-4" />
                Voltar ao login
              </button>

              <div className="text-center mb-10">
                <h1 className="text-3xl font-bold tracking-tight mb-2">Recuperar senha</h1>
                <p className="text-muted-foreground text-sm">Insira seu e-mail para receber o link de recuperação</p>
              </div>

              <form onSubmit={handleForgotSubmit} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="forgot-email" className="text-sm font-medium">E-mail</Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    placeholder="seu@email.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    onFocus={() => setIsTyping(true)}
                    onBlur={() => setIsTyping(false)}
                    required
                    autoComplete="email"
                    className="h-12 bg-background border-border/60 focus:border-primary"
                  />
                </div>

                {forgotError && (
                  <div className="p-3 text-sm text-red-400 bg-red-950/20 border border-red-900/30 rounded-lg">
                    {forgotError}
                  </div>
                )}

                <Button type="submit" className="w-full h-12 text-base font-medium" size="lg" disabled={isSendingReset}>
                  {isSendingReset ? "Enviando..." : "Enviar link de recuperação"}
                </Button>
              </form>
            </>
          )}

          {/* === REGISTER SUCCESS === */}
          {mode === 'register-success' && (
            <div className="text-center space-y-6">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto" style={{ backgroundColor: 'rgba(52, 168, 83, 0.15)' }}>
                <Check className="size-8" style={{ color: '#34A853' }} />
              </div>
              <h1 className="text-2xl font-bold tracking-tight font-display">Conta criada com sucesso!</h1>
              <p className="text-muted-foreground text-sm">
                Enviamos um link de confirmação para <strong className="text-foreground">{successEmail}</strong>.
                Verifique sua caixa de entrada para ativar sua conta.
              </p>
              <Button
                type="button"
                variant="outline"
                className="h-12"
                onClick={() => setMode('login')}
              >
                Voltar ao login
              </Button>
            </div>
          )}

          {/* === FORGOT SUCCESS === */}
          {mode === 'forgot-success' && (
            <div className="text-center space-y-6">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto" style={{ backgroundColor: 'rgba(26, 115, 232, 0.15)' }}>
                <Mail className="size-8" style={{ color: '#1A73E8' }} />
              </div>
              <h1 className="text-2xl font-bold tracking-tight font-display">Link enviado!</h1>
              <p className="text-muted-foreground text-sm">
                Verifique sua caixa de entrada em <strong className="text-foreground">{successEmail}</strong>.
                Siga as instruções no e-mail para redefinir sua senha.
              </p>
              <Button
                type="button"
                variant="outline"
                className="h-12"
                onClick={() => setMode('login')}
              >
                Voltar ao login
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export { AnimatedLoginPage };
