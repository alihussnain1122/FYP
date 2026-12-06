"use client";

import { useState } from "react";
import {
  Button,
  Card,
  ConfidenceBadge,
  EmptyState,
  EmergencyBanner,
  ListItem,
  ModalConfirmation,
  PageHeader,
  ProgressStepper,
  SegmentedControl,
  Skeleton,
  StatusBanner,
  TextField,
  Tile,
  TimePicker,
  Toast,
  Toggle,
  WarningCard,
} from "@/components/ui";
import {
  AudioIndicator,
  SpeakButton,
  VoiceControl,
} from "@/components/ui/speech-controls";
import { InstallCard } from "@/components/pwa/install-card";
import { Pictogram, type PictogramName } from "@/components/pictograms/sprite";
import { useI18n } from "@/lib/i18n/provider";

export default function ComponentGallery() {
  const { messages } = useI18n();
  const [toggleEnabled, setToggleEnabled] = useState(false);
  const [selectedFoodTime, setSelectedFoodTime] = useState("with");
  const [time, setTime] = useState("");
  const [search, setSearch] = useState("");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const pictograms: Array<{ name: PictogramName; label: string }> = [
    { name: "icon-tablet", label: messages.formTablet },
    { name: "icon-capsule", label: messages.formCapsule },
    { name: "icon-syrup", label: messages.formSyrup },
    { name: "icon-injection", label: messages.formInjection },
    { name: "icon-drops", label: messages.formDrops },
    { name: "icon-ointment", label: messages.formOintment },
    { name: "icon-time-morning", label: messages.timeMorning },
    { name: "icon-time-noon", label: messages.timeNoon },
    { name: "icon-time-evening", label: messages.timeEvening },
    { name: "icon-time-night", label: messages.timeNight },
    { name: "icon-food-before", label: messages.foodBefore },
    { name: "icon-food-after", label: messages.foodAfter },
    { name: "icon-food-with", label: messages.foodWith },
    { name: "icon-dose-count", label: messages.doseCount },
    { name: "icon-medicine-box", label: messages.medicineBox },
    { name: "icon-box-expired", label: messages.statusDanger },
    { name: "icon-box-expiring", label: messages.statusCaution },
    { name: "icon-doctor", label: messages.doctorPharmacist },
    { name: "icon-microphone", label: messages.microphone },
    { name: "icon-camera-frame", label: messages.camera },
    { name: "icon-emergency", label: messages.emergency },
    { name: "icon-medicine-default", label: messages.defaultMedicine },
  ];

  return (
    <section aria-labelledby="gallery-title" className="component-gallery">
      <PageHeader title={messages.brand} titleId="gallery-title" />

      <div className="component-gallery__group">
        <h2>{messages.confirm}</h2>
        <div className="button-row">
          <Button>{messages.confirm}</Button>
          <Button variant="secondary">{messages.cancel}</Button>
        </div>
        <Button variant="destructive">{messages.delete}</Button>
        <Tile
          description={messages.homeDescription}
          href="/profile"
          icon="icon-profile"
          title={messages.pageProfile}
        />
        <Card>
          <ListItem
            detail={messages.defaultMedicine}
            icon="icon-medicine-box"
            label={messages.medicineBox}
          />
        </Card>
      </div>

      <div className="component-gallery__group">
        <h2>{messages.language}</h2>
        <Toggle
          checked={toggleEnabled}
          label={messages.speaker}
          onChange={setToggleEnabled}
        />
        <TimePicker
          id="gallery-time"
          label={messages.timeMorning}
          onChange={setTime}
          value={time}
        />
        <TextField
          id="gallery-search"
          label={messages.searchPrescriptions}
          onChange={setSearch}
          value={search}
        />
        <SegmentedControl
          label={messages.foodBefore}
          onChange={setSelectedFoodTime}
          options={[
            { value: "before", label: messages.foodBefore },
            { value: "with", label: messages.foodWith },
            { value: "after", label: messages.foodAfter },
          ]}
          value={selectedFoodTime}
        />
      </div>

      <div className="component-gallery__group">
        <h2>{messages.statusInformation}</h2>
        <StatusBanner tone="information">
          {messages.statusInformation}
        </StatusBanner>
        <StatusBanner tone="caution">{messages.statusCaution}</StatusBanner>
        <StatusBanner tone="danger">{messages.statusDanger}</StatusBanner>
        <EmergencyBanner title={messages.emergency} />
        <WarningCard
          message={messages.storageError}
          severity={messages.statusCaution}
          title={messages.statusCaution}
        />
        <ConfidenceBadge label={messages.statusInformation} tone="high" />
        <ConfidenceBadge label={messages.statusCaution} tone="low" />
        <ProgressStepper
          currentStep={1}
          label={messages.tileScan}
          steps={[
            messages.tileScan,
            messages.pagePrescriptions,
            messages.confirm,
          ]}
        />
        <EmptyState
          icon="icon-medicine-default"
          title={messages.defaultMedicine}
        />
      </div>

      <div className="component-gallery__group">
        <h2>{messages.speechUnavailable}</h2>
        <VoiceControl speakText={messages.homeDescription} />
        <SpeakButton label={messages.listen} text={messages.homeDescription} />
        <AudioIndicator active={false} label={messages.listen} />
        <Skeleton label={messages.processing} />
        <InstallCard />
        <Button onClick={() => setShowConfirmation(true)} variant="secondary">
          {messages.details}
        </Button>
        <Button variant="icon">
          <Pictogram name="icon-plus" />
          {messages.scanNew}
        </Button>
      </div>

      <div className="component-gallery__group">
        <h2>{messages.defaultMedicine}</h2>
        <div className="component-gallery__pictograms">
          {pictograms.map((pictogram) => (
            <div className="component-gallery__pictogram" key={pictogram.name}>
              <Pictogram name={pictogram.name} />
              <span>{pictogram.label}</span>
            </div>
          ))}
        </div>
      </div>

      <Toast message={messages.toastSaved} />
      {showConfirmation ? (
        <ModalConfirmation
          cancelLabel={messages.cancel}
          confirmLabel={messages.confirm}
          description={messages.confirmDialogDescription}
          onCancel={() => setShowConfirmation(false)}
          onConfirm={() => setShowConfirmation(false)}
          title={messages.confirm}
        />
      ) : null}
    </section>
  );
}
