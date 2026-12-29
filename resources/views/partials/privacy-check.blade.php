{{-- The box that students and staff tick once. See User::PRIVACY_RULES. --}}
<div class="field">
    <label class="check privacy-check">
        <input type="checkbox" name="privacy" value="1" required @checked(old('privacy')) @error('privacy') aria-invalid="true" aria-describedby="privacy-error" @enderror>
        <span>I have read the <a href="{{ route('privacy') }}" target="_blank" rel="noopener">privacy notice</a>, and I agree that the school clinic keeps and uses my personal and health information as it says there.</span>
    </label>
    @error('privacy')<p class="field-error" id="privacy-error">{{ $message }}</p>@enderror
</div>
