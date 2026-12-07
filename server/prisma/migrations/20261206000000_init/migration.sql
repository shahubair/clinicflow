-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CLINIC_STAFF', 'DOCTOR');

-- CreateEnum
CREATE TYPE "AppointmentStatus" AS ENUM ('SCHEDULED', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "QueueStatus" AS ENUM ('WAITING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'TRANSFERRED');

-- CreateEnum
CREATE TYPE "QueuePriority" AS ENUM ('NORMAL', 'FOLLOW_UP', 'PRIORITY');

-- CreateEnum
CREATE TYPE "QueueEventType" AS ENUM ('CREATED', 'STATUS_CHANGED', 'PRIORITY_CHANGED', 'TRANSFERRED');

-- CreateTable
CREATE TABLE "Clinic" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Clinic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "clinicId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Doctor" (
    "id" UUID NOT NULL,
    "clinicId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "specialization" TEXT,
    "consultationDurationMinutes" INTEGER NOT NULL DEFAULT 15,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Doctor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Patient" (
    "id" UUID NOT NULL,
    "clinicId" UUID NOT NULL,
    "preferredDoctorId" UUID,
    "fullName" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Patient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Appointment" (
    "id" UUID NOT NULL,
    "clinicId" UUID NOT NULL,
    "doctorId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "status" "AppointmentStatus" NOT NULL DEFAULT 'SCHEDULED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Appointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QueueEntry" (
    "id" UUID NOT NULL,
    "clinicId" UUID NOT NULL,
    "doctorId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "appointmentId" UUID,
    "queueDate" DATE NOT NULL,
    "tokenNumber" INTEGER NOT NULL,
    "status" "QueueStatus" NOT NULL DEFAULT 'WAITING',
    "priority" "QueuePriority" NOT NULL DEFAULT 'NORMAL',
    "replacementEntryId" UUID,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "QueueEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QueueEvent" (
    "id" UUID NOT NULL,
    "clinicId" UUID NOT NULL,
    "patientId" UUID NOT NULL,
    "queueEntryId" UUID NOT NULL,
    "actorUserId" UUID,
    "eventType" "QueueEventType" NOT NULL,
    "fromStatus" "QueueStatus",
    "toStatus" "QueueStatus",
    "fromPriority" "QueuePriority",
    "toPriority" "QueuePriority",
    "replacementEntryId" UUID,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QueueEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_id_clinicId_key" ON "User"("id", "clinicId");

-- CreateIndex
CREATE UNIQUE INDEX "User_clinicId_email_key" ON "User"("clinicId", "email");

-- CreateIndex
CREATE INDEX "Doctor_clinicId_isActive_idx" ON "Doctor"("clinicId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Doctor_id_clinicId_key" ON "Doctor"("id", "clinicId");

-- CreateIndex
CREATE UNIQUE INDEX "Doctor_userId_clinicId_key" ON "Doctor"("userId", "clinicId");

-- CreateIndex
CREATE INDEX "Patient_clinicId_phoneNumber_idx" ON "Patient"("clinicId", "phoneNumber");

-- CreateIndex
CREATE INDEX "Patient_clinicId_preferredDoctorId_idx" ON "Patient"("clinicId", "preferredDoctorId");

-- CreateIndex
CREATE UNIQUE INDEX "Patient_id_clinicId_key" ON "Patient"("id", "clinicId");

-- CreateIndex
CREATE INDEX "Appointment_clinicId_doctorId_scheduledAt_idx" ON "Appointment"("clinicId", "doctorId", "scheduledAt");

-- CreateIndex
CREATE INDEX "Appointment_clinicId_patientId_scheduledAt_idx" ON "Appointment"("clinicId", "patientId", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "Appointment_id_clinicId_patientId_key" ON "Appointment"("id", "clinicId", "patientId");

-- CreateIndex
CREATE INDEX "QueueEntry_clinicId_doctorId_queueDate_status_priority_toke_idx" ON "QueueEntry"("clinicId", "doctorId", "queueDate", "status", "priority", "tokenNumber");

-- CreateIndex
CREATE INDEX "QueueEntry_clinicId_patientId_queueDate_idx" ON "QueueEntry"("clinicId", "patientId", "queueDate");

-- CreateIndex
CREATE INDEX "QueueEntry_clinicId_appointmentId_idx" ON "QueueEntry"("clinicId", "appointmentId");

-- CreateIndex
CREATE UNIQUE INDEX "QueueEntry_id_clinicId_patientId_key" ON "QueueEntry"("id", "clinicId", "patientId");

-- CreateIndex
CREATE UNIQUE INDEX "QueueEntry_replacementEntryId_clinicId_patientId_key" ON "QueueEntry"("replacementEntryId", "clinicId", "patientId");

-- CreateIndex
CREATE UNIQUE INDEX "QueueEntry_clinicId_doctorId_queueDate_tokenNumber_key" ON "QueueEntry"("clinicId", "doctorId", "queueDate", "tokenNumber");

-- CreateIndex
CREATE INDEX "QueueEvent_clinicId_queueEntryId_occurredAt_idx" ON "QueueEvent"("clinicId", "queueEntryId", "occurredAt");

-- CreateIndex
CREATE INDEX "QueueEvent_clinicId_actorUserId_occurredAt_idx" ON "QueueEvent"("clinicId", "actorUserId", "occurredAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Doctor" ADD CONSTRAINT "Doctor_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Doctor" ADD CONSTRAINT "Doctor_userId_clinicId_fkey" FOREIGN KEY ("userId", "clinicId") REFERENCES "User"("id", "clinicId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Patient" ADD CONSTRAINT "Patient_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Patient" ADD CONSTRAINT "Patient_preferredDoctorId_clinicId_fkey" FOREIGN KEY ("preferredDoctorId", "clinicId") REFERENCES "Doctor"("id", "clinicId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_doctorId_clinicId_fkey" FOREIGN KEY ("doctorId", "clinicId") REFERENCES "Doctor"("id", "clinicId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Appointment" ADD CONSTRAINT "Appointment_patientId_clinicId_fkey" FOREIGN KEY ("patientId", "clinicId") REFERENCES "Patient"("id", "clinicId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEntry" ADD CONSTRAINT "QueueEntry_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEntry" ADD CONSTRAINT "QueueEntry_doctorId_clinicId_fkey" FOREIGN KEY ("doctorId", "clinicId") REFERENCES "Doctor"("id", "clinicId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEntry" ADD CONSTRAINT "QueueEntry_patientId_clinicId_fkey" FOREIGN KEY ("patientId", "clinicId") REFERENCES "Patient"("id", "clinicId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEntry" ADD CONSTRAINT "QueueEntry_appointmentId_clinicId_patientId_fkey" FOREIGN KEY ("appointmentId", "clinicId", "patientId") REFERENCES "Appointment"("id", "clinicId", "patientId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEntry" ADD CONSTRAINT "QueueEntry_replacementEntryId_clinicId_patientId_fkey" FOREIGN KEY ("replacementEntryId", "clinicId", "patientId") REFERENCES "QueueEntry"("id", "clinicId", "patientId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEvent" ADD CONSTRAINT "QueueEvent_clinicId_fkey" FOREIGN KEY ("clinicId") REFERENCES "Clinic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEvent" ADD CONSTRAINT "QueueEvent_queueEntryId_clinicId_patientId_fkey" FOREIGN KEY ("queueEntryId", "clinicId", "patientId") REFERENCES "QueueEntry"("id", "clinicId", "patientId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEvent" ADD CONSTRAINT "QueueEvent_actorUserId_clinicId_fkey" FOREIGN KEY ("actorUserId", "clinicId") REFERENCES "User"("id", "clinicId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QueueEvent" ADD CONSTRAINT "QueueEvent_replacementEntryId_clinicId_patientId_fkey" FOREIGN KEY ("replacementEntryId", "clinicId", "patientId") REFERENCES "QueueEntry"("id", "clinicId", "patientId") ON DELETE RESTRICT ON UPDATE CASCADE;
