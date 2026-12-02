package com.ecommerce.auth.service;

import java.time.Instant;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ecommerce.auth.entity.RefreshToken;
import com.ecommerce.auth.entity.User;
import com.ecommerce.auth.repository.RefreshTokenRepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class RefreshTokenService {

	@Value("${application.security.jwt.refresh-token.expiration}")
	private long refreshExpirationMs;

	private final RefreshTokenRepository refreshTokenRepository;

	@Transactional
	public RefreshToken createRefreshToken(User user) {
		RefreshToken refreshToken = RefreshToken.builder().user(user).token(UUID.randomUUID().toString())
				.expiryDate(Instant.now().plusMillis(refreshExpirationMs)).revoked(false).build();
		return refreshTokenRepository.save(refreshToken);
	}

	@Transactional
	public RefreshToken rotateRefreshToken(String token) {
		RefreshToken existingToken = refreshTokenRepository.findByToken(token)
				.orElseThrow(() -> new BadCredentialsException("Invalid refresh token"));

		// Replay attack detection: if a revoked token is reused, invalidate all
		// sessions for this user
		if (existingToken.isRevoked()) {
			refreshTokenRepository.revokeAllUserTokens(existingToken.getUser());
			throw new BadCredentialsException("Refresh token reuse detected. All sessions revoked.");
		}

		if (existingToken.getExpiryDate().isBefore(Instant.now())) {
			existingToken.setRevoked(true);
			refreshTokenRepository.save(existingToken);
			throw new BadCredentialsException("Refresh token expired. Please log in again.");
		}

		existingToken.setRevoked(true);
		refreshTokenRepository.save(existingToken);

		return createRefreshToken(existingToken.getUser());
	}

	@Transactional
	public void revokeToken(String token) {
		refreshTokenRepository.findByToken(token).ifPresent(rt -> {
			rt.setRevoked(true);
			refreshTokenRepository.save(rt);
		});
	}
}